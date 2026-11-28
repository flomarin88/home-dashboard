import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import "../index.css";

/**
 * HEIGHT test of the configured home in a real engine (Story 13.1, pays TD-9,
 * UX-DR25). Runs under vitest browser mode + Playwright WebKit with compiled
 * Tailwind (vitest.layout.config.ts) — `npm run test:layout`.
 *
 * The home is rendered with the MAXIMUM known content: the 4 rooms offline with
 * a last value + timestamp (the widest line 2) and their module batteries, the
 * A/C running, the vacuum cleaning, a non-empty grocery list, the light on with
 * its brightness and colour-temperature rows, watering due, and the
 * « Extérieur » card (4.2) with a person detected at the Entrée and a passage
 * timed at the Jardin (or its offline pill when the socket is lost). It sits in a
 * 1024×748 frame that reproduces `KioskShell` (p-6, TopBar, gap-grid-gap).
 *
 * Three states, each measured (height + room-row width):
 * - rooms unavailable after a value: offline rows, every other tile live;
 * - socket lost: EVERY tile in its stale variant at once;
 * - the Salon's dB never seen (connected, unavailable from the start), its
 *   other values live: full-width values beside a stamp with NO timestamp,
 *   which shows "—" (decision D1 of the 13.1 review).
 *
 * Measured with RECTANGLES, never `scrollHeight`: on WebKit a flex column with
 * overflow:hidden does not report its descendants' overflow in scrollHeight
 * (TD-9: "ovf 0" on the iPad for 56px of real overflow).
 *
 * A guard, not a proof: desktop WebKit, not iPadOS 16.6, and no SF Pro on a
 * Linux runner. The on-device check stays due.
 */

// Mutable: rooms start live so `useEntityValue` records a last-known value,
// then go unavailable → offline row WITH "dernière donnée HH:MM". `connection`
// drives the socket-lost state; `unseen` makes one measure unavailable from
// the start (never a value, so no timestamp).
const hass = vi.hoisted(() => ({
  roomsOnline: true,
  connection: "connected",
  unseen: "",
}));

vi.mock("@hakit/core", () => {
  const last_changed = "2026-11-27T08:15:00Z";
  const entity = (state: string, attributes: Record<string, unknown> = {}) => ({
    state,
    last_changed,
    last_updated: last_changed,
    attributes,
  });
  const noop = () => Promise.resolve();
  return {
    useEntity: (id: string) => {
      // Before the room branch: the module batteries are also
      // `sensor.interieur_*` and must stay visible in the maximum content.
      // The camera batteries at 100 %, the widest value (Story 4.2).
      if (id === "sensor.entree_batterie" || id === "sensor.jardin_batterie")
        return entity("100");
      if (id.includes("batterie")) return entity("80");
      // Story 4.2: both cameras up, the Entrée detecting a person right now.
      if (id.startsWith("camera.")) return entity("idle");
      if (id === "binary_sensor.entree_personne") return entity("on");
      if (id === "binary_sensor.jardin_personne") return entity("off");
      if (id.startsWith("sensor.interieur")) {
        if (!hass.roomsOnline) return entity("unavailable");
        if (hass.unseen && id.includes(hass.unseen))
          return entity("unavailable");
        // 31.5° vs the A/C's 21° (+10.5° / clim) and vs the Salon's 20°
        // (+11.5° / obj. 20°): the longest gap texts of the row (13.2).
        if (id.includes("temperature"))
          return entity("31.53", { unit_of_measurement: "°C" });
        if (id.includes("carbone"))
          return entity("1240", { unit_of_measurement: "ppm" });
        if (id.includes("humidite"))
          return entity("48", { unit_of_measurement: "%" });
        if (id.includes("noise"))
          return entity("42", { unit_of_measurement: "dB" });
      }
      if (id.startsWith("climate."))
        return entity("cool", {
          temperature: 21,
          current_temperature: 24.5,
          fan_mode: "auto",
          swing_mode: "on",
          hvac_modes: ["off", "cool", "heat", "fan_only", "dry", "auto"],
          fan_modes: ["auto", "low", "medium", "high"],
          swing_modes: ["on", "off"],
          min_temp: 16,
          max_temp: 30,
          target_temp_step: 0.5,
        });
      if (id.startsWith("vacuum."))
        return entity("cleaning", { battery_level: 64 });
      if (id.startsWith("light."))
        return entity("on", {
          brightness: 200,
          supported_color_modes: ["color_temp"],
          color_mode: "color_temp",
          color_temp_kelvin: 4000,
          min_color_temp_kelvin: 2900,
          max_color_temp_kelvin: 7000,
        });
      if (id.startsWith("counter.")) return entity("0");
      if (id.startsWith("sensor.")) return entity("12");
      return null;
    },
    useHass: (selector: (s: { connectionStatus: string }) => unknown) =>
      selector({ connectionStatus: hass.connection }),
    useService: () => new Proxy({}, { get: () => noop }),
    // One hour ago: 30.0° and 1000 ppm → both arrows ↑ (widest: arrows shown).
    useHistory: (id: string) => ({
      entityHistory: id.includes("temperature")
        ? [{ s: "30.0", lu: 1 }]
        : id.includes("carbone")
          ? [{ s: "1000", lu: 1 }]
          : id.includes("_personne")
            ? // A passage at local midnight: always « today », whatever the
              // hour the suite runs (review: `now - 5 min` failed before 00:05).
              [{ s: "on", lu: new Date().setHours(0, 0, 0, 0) / 1000 }]
            : [],
      coordinates: [],
      timeline: [],
      loading: false,
    }),
  };
});

vi.mock("../nutriclaude", () => ({
  nutriIsConfigured: true,
  useGrocerySummary: () => ({
    pendingCount: 12,
    lastAdded: [
      { name: "Poivrons", createdAt: "2026-11-27T08:00:00Z" },
      { name: "Lait", createdAt: "2026-11-27T07:00:00Z" },
      { name: "Café", createdAt: "2026-11-27T06:00:00Z" },
    ],
    isStale: false,
    loading: false,
    since: "2026-11-27T08:00:00Z",
  }),
}));

import { HomeByDomain } from "./HomeByDomain";
import { KioskFrame } from "../test/kiosk-frame";
import {
  expectInside,
  STAGE_PADDING,
  VIEWPORT_H,
  contentExtent,
  lowestDescendantBottom,
  settle,
} from "../test/kiosk-measure";

/** The home in the shared kiosk frame (`src/test/kiosk-frame.tsx`). */
function Home() {
  return (
    <KioskFrame>
      <HomeByDomain />
    </KioskFrame>
  );
}

beforeEach(() => {
  hass.roomsOnline = true;
  hass.connection = "connected";
  hass.unseen = "";
});
// `globals: false` → Testing Library does not auto-clean between tests.
afterEach(cleanup);

/** Height: each column holds its content, nothing passes the stage padding. */
function expectFitsHeight(state: string) {
  const grid = document.querySelector('[data-testid="home-grid"]')!;
  // CSS really applied (else every height is meaningless and the test would
  // pass on an empty layout): the gap token and a fixed room-row height.
  expect(getComputedStyle(grid).rowGap).toBe("14px");
  const firstRow = roomRow("Parents");
  expect(firstRow.getBoundingClientRect().height).toBe(76);

  const report: string[] = [];
  const columns = Array.from(
    document.querySelectorAll('[data-testid="home-col"]'),
  );
  expect(columns).toHaveLength(2);
  // The column's LAST section card stretches to the column (flex-1), so
  // measure what is INSIDE it: its content block (its last child — since 4.2
  // the right column opens with the « Extérieur » card, whose heading row is
  // also a `section > div`), plus the card's bottom padding.
  const contentBottom = (col: Element) => {
    const cards = col.querySelectorAll("section");
    const content = cards[cards.length - 1].lastElementChild!;
    return (
      lowestDescendantBottom(content) +
      parseFloat(getComputedStyle(content.parentElement!).paddingBottom)
    );
  };
  columns.forEach((col, i) => {
    const colBottom = col.getBoundingClientRect().bottom;
    const over = Math.ceil(contentBottom(col) - colBottom);
    report.push(
      `[${state}] column ${i}: bottom ${colBottom.toFixed(1)}, content ${contentBottom(col).toFixed(1)} (${over > 0 ? `+${over}px OVER` : `${-over}px spare`})`,
    );
  });
  // The grid itself is `flex-1` in a fixed-height stage, so ITS bottom is
  // always 724 — measuring it would be vacuous. What must stay above the
  // stage padding is every rendered descendant of the stage (top bar + grid
  // + whatever a card spills).
  const stage = grid.parentElement!;
  const pageBottom = Math.max(
    ...columns.map(contentBottom),
    ...Array.from(stage.children).map(lowestDescendantBottom),
  );
  report.push(
    `[${state}] page content bottom ${pageBottom.toFixed(1)} (max ${VIEWPORT_H - STAGE_PADDING})`,
  );

  columns.forEach((col, i) => {
    const over =
      Math.max(lowestDescendantBottom(col), contentBottom(col)) -
      col.getBoundingClientRect().bottom;
    expect(over, `column ${i} overflows — ${report[i]}`).toBeLessThanOrEqual(
      0.5,
    );
  });
  expect(pageBottom, report.at(-1)).toBeLessThanOrEqual(
    VIEWPORT_H - STAGE_PADDING + 0.5,
  );
  return report;
}

/**
 * The « Extérieur » card (4.2, AC 6): present, on top of the right column,
 * each camera row (and its heading) wholly inside the card — a clipped row
 * would still let the page « fit ».
 */
function expectOutdoorCardHolds(state: string): string {
  const button = document.querySelector(
    'button[aria-label="Extérieur — ouvrir les caméras"]',
  );
  expect(button, `[${state}] Extérieur card missing`).not.toBeNull();
  const card = button!.querySelector("section")!;
  const rows = Array.from(card.querySelectorAll("li"));
  expect(rows).toHaveLength(2);
  const spare = expectInside(
    card,
    [card.firstElementChild!, ...rows],
    `[${state}] Extérieur`,
  );
  return `[${state}] Extérieur card ${card.getBoundingClientRect().height.toFixed(1)}px high, rows ${spare.bottom.toFixed(1)}px spare below, ${spare.right.toFixed(1)}px right`;
}

function roomRow(label: string) {
  const name = Array.from(document.querySelectorAll("button span")).find(
    (el) => el.textContent === label,
  );
  return name!.closest("button")!;
}

/**
 * Width of the three-level room row (13.2, D1): left cells (name + battery,
 * CO₂ pill, humidity / dB) and right cells (temperature + arrow, gap text or
 * offline stamp). Nothing may spill past the row's inner right edge (the
 * button does not clip), and no left content may run under the right content
 * it sits beside. `expectStamp`: every measured row is offline.
 */
function expectRoomRowsFitWidth(
  state: string,
  labels = ["Parents", "Gaspard", "Nathan", "Salon"],
  expectStamp = true,
) {
  const report: string[] = [];
  for (const label of labels) {
    const row = roomRow(label);
    const innerRight =
      row.getBoundingClientRect().right -
      parseFloat(getComputedStyle(row).paddingRight);
    const { right } = contentExtent(row);
    expect(
      right,
      `[${state}] ${label} row spills ${Math.ceil(right - innerRight)}px to the right`,
    ).toBeLessThanOrEqual(innerRight + 0.5);
    if (expectStamp)
      expect(
        row.querySelector(".sr-only")?.textContent ?? "",
        `[${state}] ${label}: offline stamp missing`,
      ).toMatch(/^Hors ligne/);

    const cells = Array.from(row.firstElementChild!.children);
    const left = cells.filter((c) => c.className.includes("col-start-1"));
    const rightCells = cells.filter((c) => c.className.includes("col-start-2"));
    expect(left, `[${state}] ${label}: grid cells`).toHaveLength(3);
    expect(rightCells, `[${state}] ${label}: grid cells`).toHaveLength(2);
    let spare = Infinity;
    for (const a of left) {
      const ra = a.getBoundingClientRect();
      for (const b of rightCells) {
        const rb = b.getBoundingClientRect();
        if (ra.bottom <= rb.top || rb.bottom <= ra.top) continue; // not beside
        const aRight = contentExtent(a).right;
        const bLeft = contentExtent(b).left;
        if (!Number.isFinite(aRight) || !Number.isFinite(bLeft)) continue;
        expect(
          aRight,
          `[${state}] ${label}: left content runs ${Math.ceil(aRight - bLeft)}px under the right content`,
        ).toBeLessThanOrEqual(bLeft + 0.5);
        spare = Math.min(spare, bLeft - aRight);
      }
    }
    report.push(
      `[${state}] ${label}: ${spare.toFixed(1)}px between left and right content`,
    );
  }
  return report;
}

describe("HomeByDomain — fits 1024×748 with the maximum known content (WebKit)", () => {
  it("runs in the kiosk's time zone (the stamps are local HH:MM)", () => {
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(
      "Europe/Paris",
    );
  });

  it("live, longest gap texts and both arrows: columns hold, rows fit", async () => {
    const { getAllByText, getAllByRole, getByText } = render(<Home />);
    // Highest Extérieur content (4.2): a person detected + a timed passage.
    expect(getByText("Personne détectée")).toBeTruthy();
    expect(getByText(/^Calme · \d\d:\d\d$/)).toBeTruthy();
    // Widest LIVE content (13.2): gap texts + ↑ arrows on every row.
    expect(getAllByText(/\/ clim$/)).toHaveLength(3);
    expect(getAllByText(/\/ obj\. 20°$/)).toHaveLength(1);
    expect(getAllByRole("img", { name: "en hausse" })).toHaveLength(8);
    await settle();
    console.info(
      [
        ...expectFitsHeight("live"),
        expectOutdoorCardHolds("live"),
        ...expectRoomRowsFitWidth("live", undefined, false),
      ].join("\n"),
    );
  });

  it("rooms offline after a value: columns hold, rows fit their width", async () => {
    const { rerender, getAllByText } = render(<Home />);
    hass.roomsOnline = false;
    rerender(<Home />);
    // The offline rows must actually carry the timestamped pill (widest state)
    // and the bedrooms their battery pill (line 1 at full width).
    expect(getAllByText(/dernière donnée/).length).toBeGreaterThanOrEqual(4);
    for (const bedroom of ["Parents", "Gaspard", "Nathan"]) {
      expect(
        roomRow(bedroom).querySelector('[aria-label^="Batterie"]'),
        `${bedroom}: battery pill missing`,
      ).not.toBeNull();
    }
    await settle();
    console.info(
      [
        ...expectFitsHeight("rooms offline"),
        ...expectRoomRowsFitWidth("rooms offline"),
      ].join("\n"),
    );
  });

  it("socket lost: every tile stale at once still fits", async () => {
    const { rerender, getAllByText } = render(<Home />);
    hass.connection = "disconnected";
    rerender(<Home />);
    expect(getAllByText(/dernière donnée/).length).toBeGreaterThanOrEqual(4);
    await settle();
    console.info(
      [
        ...expectFitsHeight("socket lost"),
        expectOutdoorCardHolds("socket lost"),
        ...expectRoomRowsFitWidth("socket lost"),
      ].join("\n"),
    );
  });

  it("Salon dB never seen: live values beside a timestamp-less stamp (—) fit", async () => {
    hass.unseen = "noise"; // connected, the sonomètre never reported
    const { getByText } = render(<Home />);
    // The Salon row is offline WITHOUT a timestamp, its other values live.
    expect(getByText("Hors ligne")).toHaveClass("sr-only");
    expect(roomRow("Salon").textContent).toMatch(/1240 ppm.*48 %.*— dB/);
    await settle();
    console.info(
      [
        ...expectFitsHeight("Salon dB never seen"),
        ...expectRoomRowsFitWidth("Salon dB never seen", ["Salon"]),
      ].join("\n"),
    );
  });
});
