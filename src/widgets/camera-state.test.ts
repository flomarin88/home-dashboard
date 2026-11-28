import { describe, it, expect } from "vitest";
import {
  cameraRowState,
  cameraStateLabel,
  lastPassageToday,
  type EntityRead,
} from "./camera-state";

// TZ is pinned to Europe/Paris (vitest.config.ts): local midnight is 23:00Z
// in winter. "Now" = 2026-11-28 14:30 local.
const NOW = new Date(2026, 10, 28, 14, 30);
const sec = (d: Date) => d.getTime() / 1000;
const at = (h: number, m = 0, day = 28) => sec(new Date(2026, 10, day, h, m));

const ok = (value: string): EntityRead => ({
  value,
  isStale: false,
  loading: false,
});
const gone: EntityRead = { value: null, isStale: true, loading: false };

describe("lastPassageToday", () => {
  it("returns the START of the last passage of the day (off → on)", () => {
    const h = [
      { s: "off", lu: at(0, 0) },
      { s: "on", lu: at(8, 12) },
      { s: "off", lu: at(8, 13) },
    ];
    expect(lastPassageToday(h, NOW)?.getTime()).toBe(at(8, 12) * 1000);
  });

  it("keeps the LATEST of several passages", () => {
    const h = [
      { s: "on", lu: at(7, 5) },
      { s: "off", lu: at(7, 6) },
      { s: "on", lu: at(11, 40) },
      { s: "off", lu: at(11, 41) },
    ];
    expect(lastPassageToday(h, NOW)?.getTime()).toBe(at(11, 40) * 1000);
  });

  it("ignores a passage of yesterday, even late in the evening", () => {
    const h = [
      { s: "on", lu: at(23, 50, 27) },
      { s: "off", lu: at(23, 51, 27) },
    ];
    expect(lastPassageToday(h, NOW)).toBeNull();
  });

  it("counts a passage starting exactly at midnight", () => {
    const h = [
      { s: "off", lu: at(23, 0, 27) },
      { s: "on", lu: at(0, 0) },
      { s: "off", lu: at(0, 1) },
    ];
    expect(lastPassageToday(h, NOW)?.getTime()).toBe(at(0, 0) * 1000);
  });

  it("does not take a repeated `on` (attribute update) as a new passage", () => {
    const h = [
      { s: "on", lu: at(9, 0) },
      { s: "on", lu: at(9, 1) },
      { s: "off", lu: at(9, 2) },
    ];
    expect(lastPassageToday(h, NOW)?.getTime()).toBe(at(9, 0) * 1000);
  });

  it("an `unavailable` blip inside a detection does not start a new passage", () => {
    const h = [
      { s: "on", lu: at(9, 0) },
      { s: "unavailable", lu: at(9, 1) },
      { s: "on", lu: at(9, 2) },
      { s: "off", lu: at(9, 3) },
    ];
    expect(lastPassageToday(h, NOW)?.getTime()).toBe(at(9, 0) * 1000);
  });

  it("prefers last_changed over last_updated when HA sends both", () => {
    const h = [{ s: "on", lu: at(9, 5), lc: at(9, 0) }];
    expect(lastPassageToday(h, NOW)?.getTime()).toBe(at(9, 0) * 1000);
  });

  it("sorts unordered points before reading transitions", () => {
    const h = [
      { s: "off", lu: at(10, 1) },
      { s: "on", lu: at(10, 0) },
      { s: "off", lu: at(6, 0) },
    ];
    expect(lastPassageToday(h, NOW)?.getTime()).toBe(at(10, 0) * 1000);
  });

  it("is null without any `on`", () => {
    expect(lastPassageToday([{ s: "off", lu: at(1, 0) }], NOW)).toBeNull();
    expect(lastPassageToday([], NOW)).toBeNull();
  });
});

describe("cameraRowState", () => {
  const base = {
    connected: true,
    camera: ok("idle"),
    person: ok("off"),
    history: [] as { s: string; lu: number }[],
    now: NOW,
  };

  it("a person detected right now", () => {
    expect(cameraRowState({ ...base, person: ok("on") })).toEqual({
      kind: "detected",
    });
  });

  it("calm, with today's last passage", () => {
    const history = [
      { s: "on", lu: at(8, 12) },
      { s: "off", lu: at(8, 13) },
    ];
    const st = cameraRowState({ ...base, history });
    expect(st.kind).toBe("calm");
    expect(st.kind === "calm" && st.since?.getTime()).toBe(at(8, 12) * 1000);
  });

  it("calm without a passage today", () => {
    expect(cameraRowState(base)).toEqual({ kind: "calm", since: null });
  });

  it("an unavailable camera (socket open) → unavailable, whatever the sensor says", () => {
    expect(cameraRowState({ ...base, camera: gone, person: ok("on") })).toEqual(
      { kind: "unavailable" },
    );
  });

  it("a missing or unavailable person sensor → no passage state, never an invented « Calme »", () => {
    expect(cameraRowState({ ...base, person: gone })).toEqual({
      kind: "noPerson",
    });
  });

  it("socket lost → stale (the passage state could be wrong)", () => {
    expect(
      cameraRowState({
        ...base,
        connected: false,
        camera: { value: "idle", isStale: true, loading: false },
        person: { value: "on", isStale: true, loading: false },
      }),
    ).toEqual({ kind: "stale" });
  });

  it("still connecting with nothing seen → loading", () => {
    expect(
      cameraRowState({
        ...base,
        connected: false,
        camera: { value: null, isStale: true, loading: true },
      }),
    ).toEqual({ kind: "loading" });
  });
});

describe("cameraStateLabel", () => {
  it("puts every state into words (UX-DR14)", () => {
    expect(cameraStateLabel({ kind: "detected" })).toBe("Personne détectée");
    expect(
      cameraStateLabel({ kind: "calm", since: new Date(2026, 10, 28, 8, 12) }),
    ).toBe("Calme · 08:12");
    expect(cameraStateLabel({ kind: "calm", since: null })).toBe("Calme");
    expect(cameraStateLabel({ kind: "unavailable" })).toBe("Indisponible");
    expect(cameraStateLabel({ kind: "noPerson" })).toBeNull();
    expect(cameraStateLabel({ kind: "stale" })).toBeNull();
    expect(cameraStateLabel({ kind: "loading" })).toBeNull();
  });
});
