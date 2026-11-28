import { describe, it, expect } from "vitest";
import {
  gapLevel,
  gapClass,
  formatGap,
  roomReference,
  trendOf,
  TEMP_TREND_DELTA,
  CO2_TREND_DELTA,
} from "./room-trend";

describe("gapLevel — UX-DR34 bands on the gap to the reference", () => {
  it.each([
    [0, "neutral"],
    [0.5, "neutral"], // ±0.5 inclusive is neutral
    [-0.5, "neutral"],
    [0.54, "neutral"], // rounded to 0.1 first: shows "+0.5°", so neutral
    [0.6, "warm"],
    [2, "warm"], // +2 inclusive is warm
    [2.04, "warm"],
    [2.1, "hot"],
    [-0.6, "cool"],
    [-5, "cool"],
  ] as const)("gap %s → %s", (gap, level) => {
    expect(gapLevel(gap)).toBe(level);
  });

  it("maps each level to ONE literal text class", () => {
    expect(gapClass("neutral")).toBe("text-text");
    expect(gapClass("warm")).toBe("text-t-warm");
    expect(gapClass("hot")).toBe("text-security-alert");
    expect(gapClass("cool")).toBe("text-t-cool");
  });
});

describe("formatGap — the gap in words (colour never alone, UX-DR14)", () => {
  it("signs and rounds to one decimal against the A/C setpoint", () => {
    expect(formatGap(1.6, "clim")).toBe("+1.6° / clim");
    expect(formatGap(2.44, "clim")).toBe("+2.4° / clim");
  });

  it("uses a true minus sign (U+2212), not a hyphen", () => {
    expect(formatGap(-1.6, "clim")).toBe("−1.6° / clim");
  });

  it("names the Salon's fixed target", () => {
    expect(formatGap(1.4, "salon")).toBe("+1.4° / obj. 20°");
  });

  it("reads « ≈ » inside the neutral band", () => {
    expect(formatGap(0.3, "clim")).toBe("≈ consigne");
    expect(formatGap(-0.5, "salon")).toBe("≈ obj. 20°");
  });
});

describe("roomReference — what each room is compared to", () => {
  const running = { mode: "cool", setpoint: 22, isStale: false };

  it("the Salon (RDC) uses the fixed 20° target, never the A/C", () => {
    expect(roomReference("rdc", running)).toEqual({
      kind: "salon",
      value: 20,
    });
    expect(roomReference("rdc", null)).toEqual({ kind: "salon", value: 20 });
  });

  it("an upstairs room uses the A/C setpoint while it runs", () => {
    expect(roomReference("etage1", running)).toEqual({
      kind: "clim",
      value: 22,
    });
  });

  it("A/C off → no reference, « clim arrêtée » (D3), even with a setpoint", () => {
    expect(
      roomReference("etage1", { mode: "off", setpoint: 22, isStale: false }),
    ).toEqual({ kind: "none", label: "clim arrêtée" });
  });

  it("running without a numeric setpoint, stale or absent → « pas de consigne »", () => {
    const none = { kind: "none", label: "pas de consigne" };
    expect(
      roomReference("etage1", {
        mode: "fan_only",
        setpoint: null,
        isStale: false,
      }),
    ).toEqual(none);
    expect(roomReference("etage1", { ...running, isStale: true })).toEqual(
      none,
    );
    expect(roomReference("etage1", null)).toEqual(none);
  });
});

describe("trendOf — direction over the last hour", () => {
  const h = (...pts: [number, string][]) => pts.map(([lu, s]) => ({ lu, s }));

  it("compares the current value to the OLDEST point of the window", () => {
    // Oldest (t=100) is 21.0 even if listed last; current 21.4 → +0.4 → up.
    expect(
      trendOf(h([200, "21.2"], [100, "21.0"]), "21.4", TEMP_TREND_DELTA),
    ).toBe("up");
  });

  it("uses inclusive ±0.3° bounds, immune to float noise (21.8 − 21.5)", () => {
    expect(trendOf(h([1, "21.5"]), "21.8", TEMP_TREND_DELTA)).toBe("up");
    expect(trendOf(h([1, "21.5"]), "21.2", TEMP_TREND_DELTA)).toBe("down");
    expect(trendOf(h([1, "21.5"]), "21.7", TEMP_TREND_DELTA)).toBe("flat");
  });

  it("uses inclusive ±100 ppm bounds for CO₂", () => {
    expect(trendOf(h([1, "800"]), "900", CO2_TREND_DELTA)).toBe("up");
    expect(trendOf(h([1, "800"]), "700", CO2_TREND_DELTA)).toBe("down");
    expect(trendOf(h([1, "800"]), "899", CO2_TREND_DELTA)).toBe("flat");
  });

  it("prefers last_changed over last_updated to order points", () => {
    const pts = [
      { s: "20.0", lu: 50, lc: 300 },
      { s: "21.0", lu: 60, lc: 100 },
    ];
    expect(trendOf(pts, "21.0", TEMP_TREND_DELTA)).toBe("flat");
  });

  it("returns null without usable history or current value", () => {
    expect(trendOf([], "21", TEMP_TREND_DELTA)).toBeNull();
    expect(trendOf(h([1, "unavailable"]), "21", TEMP_TREND_DELTA)).toBeNull();
    expect(trendOf(h([1, "21"]), null, TEMP_TREND_DELTA)).toBeNull();
    expect(trendOf(h([1, "21"]), "unknown", TEMP_TREND_DELTA)).toBeNull();
  });
});
