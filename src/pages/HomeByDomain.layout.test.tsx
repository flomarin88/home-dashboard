import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import "../index.css";

/**
 * HEIGHT test of the configured home in a real engine (Story 13.1, pays TD-9,
 * UX-DR25). Runs under vitest browser mode + Playwright WebKit with compiled
 * Tailwind (vitest.layout.config.ts) — `npm run test:layout`.
 *
 * The home is rendered with the MAXIMUM known content: the 4 rooms offline with
 * a last value + timestamp (the widest line 2) and their module batteries, the
 * A/C running, the vacuum cleaning, a non-empty grocery list, the light on with
 * its brightness and colour-temperature rows, watering due. It sits in a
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

const VIEWPORT_H = 748;
const STAGE_PADDING = 24; // KioskShell `p-6`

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
      if (id.includes("batterie")) return entity("80");
      if (id.startsWith("sensor.interieur")) {
        if (!hass.roomsOnline) return entity("unavailable");
        if (hass.unseen && id.includes(hass.unseen))
          return entity("unavailable");
        if (id.includes("temperature"))
          return entity("21.53", { unit_of_measurement: "°C" });
        if (id.includes("carbone"))
          return entity("1240", { unit_of_measurement: "ppm" });
        if (id.includes("humidite"))
          return entity("48", { unit_of_measurement: "%" });
        if (id.includes("noise"))
          return entity("42", { unit_of_measurement: "dB" });
      }
      if (id.startsWith("climate."))
        return entity("cool", {
          temperature: 22,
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
    useHistory: () => ({
      entityHistory: [],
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

import { TopBar } from "../ui/TopBar";
import { HomeByDomain } from "./HomeByDomain";

function KioskFrame() {
  // Mirrors KioskShell (App.tsx): the fixed 1024×748 visible viewport and the
  // stage with its padding, gap and `overflow-hidden`.
  return (
    <MemoryRouter>
      <main className="fixed top-0 left-0 flex h-[748px] w-[1024px] items-center justify-center overflow-hidden">
        <div className="relative flex h-full w-full max-w-[1024px] flex-col gap-grid-gap overflow-hidden p-6 text-text">
          <TopBar />
          <HomeByDomain />
        </div>
      </main>
    </MemoryRouter>
  );
}

function lowestDescendantBottom(el: Element): number {
  let max = el.getBoundingClientRect().bottom;
  for (const d of el.querySelectorAll("*")) {
    const r = d.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    max = Math.max(max, r.bottom);
  }
  return max;
}

beforeEach(() => {
  hass.roomsOnline = true;
  hass.connection = "connected";
  hass.unseen = "";
});
// `globals: false` → Testing Library does not auto-clean between tests.
afterEach(cleanup);

async function settle() {
  await document.fonts.ready;
  await new Promise((r) => requestAnimationFrame(() => r(null)));
}

/** Height: each column holds its content, nothing passes the stage padding. */
function expectFitsHeight(state: string) {
  const grid = document.querySelector('[data-testid="home-grid"]')!;
  // CSS really applied (else every height is meaningless and the test would
  // pass on an empty layout): the gap token and a fixed room-row height.
  expect(getComputedStyle(grid).rowGap).toBe("14px");
  const firstRow = roomRow("Parents");
  expect(firstRow.getBoundingClientRect().height).toBe(64);

  const report: string[] = [];
  const columns = Array.from(
    document.querySelectorAll('[data-testid="home-col"]'),
  );
  expect(columns).toHaveLength(2);
  // The section card stretches to the column (flex-1), so measure what is
  // INSIDE it: the card's content block, plus the card's bottom padding.
  const contentBottom = (col: Element) => {
    const content = col.querySelector("section > div")!;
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

function roomRow(label: string) {
  const name = Array.from(document.querySelectorAll("button span")).find(
    (el) => el.textContent === label,
  );
  return name!.closest("button")!;
}

/**
 * Width: an offline row carries the attenuated values AND the compact stamp
 * on line 2 (widest case: the Salon's CO₂ + humidity + dB). Nothing may spill
 * past the row's inner right edge (the button does not clip), and the values
 * may not slide under the stamp.
 */
function expectRoomRowsFitWidth(
  state: string,
  labels = ["Parents", "Gaspard", "Nathan", "Salon"],
) {
  const report: string[] = [];
  for (const label of labels) {
    const row = roomRow(label);
    const innerRight =
      row.getBoundingClientRect().right -
      parseFloat(getComputedStyle(row).paddingRight);
    let right = 0;
    for (const d of row.querySelectorAll("*")) {
      const r = d.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      right = Math.max(right, r.right);
    }
    expect(
      right,
      `[${state}] ${label} row spills ${Math.ceil(right - innerRight)}px to the right`,
    ).toBeLessThanOrEqual(innerRight + 0.5);
    // The stamp is `shrink-0 ml-auto`, so a too-long line does not spill: the
    // values slide UNDER it. Line 2 = [values, stamp]: no overlap.
    const [values, stamp] = Array.from(row.children[1].children);
    expect(stamp, `[${state}] ${label}: offline stamp missing`).toBeDefined();
    let valuesRight = 0;
    for (const d of values.querySelectorAll("*")) {
      valuesRight = Math.max(valuesRight, d.getBoundingClientRect().right);
    }
    const stampLeft = stamp.getBoundingClientRect().left;
    expect(
      valuesRight,
      `[${state}] ${label}: values run ${Math.ceil(valuesRight - stampLeft)}px under the offline stamp`,
    ).toBeLessThanOrEqual(stampLeft + 0.5);
    report.push(
      `[${state}] ${label}: ${(stampLeft - valuesRight).toFixed(1)}px between values and stamp`,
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

  it("rooms offline after a value: columns hold, rows fit their width", async () => {
    const { rerender, getAllByText } = render(<KioskFrame />);
    hass.roomsOnline = false;
    rerender(<KioskFrame />);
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
    const { rerender, getAllByText } = render(<KioskFrame />);
    hass.connection = "disconnected";
    rerender(<KioskFrame />);
    expect(getAllByText(/dernière donnée/).length).toBeGreaterThanOrEqual(4);
    await settle();
    console.info(
      [
        ...expectFitsHeight("socket lost"),
        ...expectRoomRowsFitWidth("socket lost"),
      ].join("\n"),
    );
  });

  it("Salon dB never seen: live values beside a timestamp-less stamp (—) fit", async () => {
    hass.unseen = "noise"; // connected, the sonomètre never reported
    const { getByText } = render(<KioskFrame />);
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
