import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import "../index.css";
import type { EntityEntry } from "../entities";

/**
 * HEIGHT and WIDTH of `/lumieres` in a real engine (Story 13.4, AC 4), under
 * vitest browser mode + Playwright WebKit with compiled Tailwind.
 *
 * The maximum config: the 7 rooms of mock v3 (4 at the RDC, 3 upstairs, so
 * the upstairs row carries « Tout l'étage »), every light on at 100 % (the
 * widest « Allumée · 100 % »), every one dimmable AND tintable, Gaspard and
 * Nathan as kids (64px button, 56px controls — the tallest cards). A guard,
 * not a proof (desktop WebKit, not iPadOS 16.6).
 */
const hass = vi.hoisted(() => ({ connection: "connected" }));

const ROOMS: [string, string, "rdc" | "etage1"][] = [
  ["bureau", "Bureau", "rdc"],
  ["salon", "Salon", "rdc"],
  ["salle_a_manger", "Salle à manger", "rdc"],
  ["cuisine", "Cuisine", "rdc"],
  ["parents", "Parents", "etage1"],
  ["gaspard", "Gaspard", "etage1"],
  ["nathan", "Nathan", "etage1"],
];
const MAX_LIGHTS: EntityEntry[] = ROOMS.map(([id, label, floor]) => ({
  entityId: `light.${id}`,
  room: "salon",
  domain: "light",
  service: "light.toggle",
  label,
  floor,
  kid: id === "gaspard" || id === "nathan",
}));

vi.mock("@hakit/core", () => {
  const entity = () => ({
    state: hass.connection === "connected" ? "on" : "unavailable",
    last_changed: "2026-11-30T08:00:00Z",
    attributes: {
      brightness: 255,
      color_temp_kelvin: 4000,
      min_color_temp_kelvin: 2900,
      max_color_temp_kelvin: 7000,
      supported_color_modes: ["color_temp"],
    },
    service: new Proxy({}, { get: () => () => Promise.resolve() }),
  });
  const store = () => ({
    connectionStatus: hass.connection,
    entities: new Proxy({}, { get: () => entity() }),
    connection: { sendMessagePromise: () => new Promise(() => {}) },
  });
  const useHass = (selector: (s: ReturnType<typeof store>) => unknown) =>
    selector(store());
  useHass.getState = store;
  return {
    HassConnect: () => null,
    useEntity: () => entity(),
    useHass,
    useService: () => new Proxy({}, { get: () => () => Promise.resolve() }),
  };
});
vi.mock("../entities", async (orig) => ({
  ...(await orig<typeof import("../entities")>()),
  lights: () => MAX_LIGHTS,
}));

import { LightsDetailContent } from "./LightsDetail";
import { KioskFrame } from "../test/kiosk-frame";
import {
  expectHeaderFits,
  expectStageFits,
  settle,
} from "../test/kiosk-measure";

function Page() {
  return (
    <KioskFrame path="/lumieres">
      <LightsDetailContent />
    </KioskFrame>
  );
}

beforeEach(() => {
  hass.connection = "connected";
});
afterEach(cleanup);

function header() {
  return Array.from(document.querySelectorAll("button"))
    .find((b) => /Accueil/.test(b.textContent ?? ""))!
    .closest("div")!;
}

/** Text wider or taller than its own box (a Range, never scrollWidth), or "". */
function cutText(el: HTMLElement): string {
  const range = document.createRange();
  range.selectNodeContents(el);
  const r = range.getBoundingClientRect();
  const box = el.getBoundingClientRect();
  return r.width > box.width + 0.5 || r.height > box.height + 0.5
    ? `« ${el.textContent} » ${r.width.toFixed(0)}×${r.height.toFixed(0)}px in ${box.width.toFixed(0)}×${box.height.toFixed(0)}px`
    : "";
}

/**
 * Every cell of every floor row: inside its row's width, no text cut, every
 * control at its NFR2 height. Returns the narrowest cell and the tallest row.
 */
function expectCellsHold(state: string): string {
  const rows = Array.from(
    document.querySelectorAll<HTMLElement>('[data-testid="lights-floor"]'),
  );
  expect(rows.map((r) => r.dataset.floor)).toEqual(["rdc", "etage1"]);
  const report: string[] = [];
  for (const row of rows) {
    const grid = row.querySelector(".grid-cols-4")!;
    const gridBox = grid.getBoundingClientRect();
    for (const cell of Array.from(grid.children) as HTMLElement[]) {
      const box = cell.getBoundingClientRect();
      expect(box.right).toBeLessThanOrEqual(gridBox.right + 0.5);
      for (const el of cell.querySelectorAll<HTMLElement>("span, button")) {
        if (!el.textContent) continue;
        expect(cutText(el), `[${state}] ${row.dataset.floor}`).toBe("");
        const r = el.getBoundingClientRect();
        expect(
          r.right,
          `[${state}] « ${el.textContent} » past its cell`,
        ).toBeLessThanOrEqual(box.right + 0.5);
      }
    }
    report.push(
      `[${state}] ${row.dataset.floor}: ${grid.children.length} cells, ${(grid.children[0] as HTMLElement).getBoundingClientRect().width.toFixed(0)}px wide, row ${gridBox.height.toFixed(0)}px high`,
    );
  }
  // The floors block is `flex-1` (the note is pinned under it): the real
  // slack is between the last row and the block's bottom, never negative.
  const block = rows[0].parentElement!.getBoundingClientRect();
  const slack = block.bottom - rows.at(-1)!.getBoundingClientRect().bottom;
  expect(slack, `[${state}] the floor rows overflow`).toBeGreaterThanOrEqual(
    -0.5,
  );
  report.push(`[${state}] ${slack.toFixed(1)}px spare under the floor rows`);
  return report.join("\n");
}

describe("LightsDetail — fits 1024×748 (WebKit)", () => {
  it("7 lights on at 100 %, dimmable and tintable, two kids: no scroll, nothing cut", async () => {
    const { getAllByText, getByText } = render(<Page />);
    await settle();
    expect(getAllByText("Allumée · 100 %")).toHaveLength(7);
    expect(getByText("Tout l'étage")).toBeTruthy();
    // Kids' controls are really taller (CSS applied, else nothing is measured).
    const kid = Array.from(document.querySelectorAll("button")).find(
      (b) => b.getAttribute("aria-label") === "Éteindre Gaspard",
    )!;
    expect(kid.getBoundingClientRect().height).toBeGreaterThanOrEqual(64);
    console.info(
      [
        expectStageFits("7 lights on"),
        expectHeaderFits(header(), "7 lights on"),
        expectCellsHold("7 lights on"),
      ].join("\n"),
    );
  });

  it("socket lost: every card « Hors ligne » still fits", async () => {
    hass.connection = "disconnected";
    const { getAllByText } = render(<Page />);
    await settle();
    expect(getAllByText("Hors ligne").length).toBeGreaterThanOrEqual(7);
    console.info(
      [
        expectStageFits("socket lost"),
        expectHeaderFits(header(), "socket lost"),
        expectCellsHold("socket lost"),
      ].join("\n"),
    );
  });
});
