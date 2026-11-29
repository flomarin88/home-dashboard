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
  // Story 12.1: "charging" (end + power, the longest charge line) or
  // "no_power" (the longest charging state in the hero row).
  tesla: "charging" as "charging" | "no_power" | "starting",
}));

vi.mock("@hakit/core", () => {
  const last_changed = "2026-11-27T08:15:00Z";
  const noop = () => Promise.resolve();
  const entity = (state: string, attributes: Record<string, unknown> = {}) => ({
    state,
    last_changed,
    last_updated: last_changed,
    attributes,
    // Story 12.2: the Tesla controls call entity.service.* (no-ops here).
    service: new Proxy({}, { get: () => noop }),
  });
  // The Tesla at its highest / widest (Story 12.1): asleep (the longest
  // freshness text), a door, a window and the trunk open (« +2 »), 100 %.
  const tesla = (id: string): string | undefined => {
    const role = id.replace(/^[a-z_]+\.parking_tesla_/, "");
    const charging = hass.tesla === "charging";
    const states: Record<string, string> = {
      niveau_de_batterie: "100",
      autonomie_de_batterie: "498.7",
      en_charge: hass.tesla,
      temps_avant_la_charge_complete: charging
        ? "2026-11-29T05:10:00Z"
        : "unavailable",
      limite_de_recharge: "100",
      puissance_du_chargeur: charging ? "11.4" : "0",
      statut: "off",
      temperature_interieure: "-12.5",
      temperature_exterieure: "-18.5",
      verrou: "locked",
      climatisation: "off",
      coffre: "open",
      coffre_avant: "closed",
      portiere_avant_conducteur: "on",
      vitre_arriere_passager: "on",
    };
    if (role in states) return states[role];
    if (role.startsWith("portiere_") || role.startsWith("vitre_")) return "off";
    return undefined;
  };
  return {
    useEntity: (id: string) => {
      if (id.includes("parking_tesla")) {
        const v = tesla(id);
        return v === undefined ? null : entity(v);
      }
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
import { usePendingStore } from "../state/pending";
import { KioskFrame } from "../test/kiosk-frame";
import {
  expectInside,
  paintedBox,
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
  hass.tesla = "charging";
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
  const button = document.querySelector('[data-testid="outdoor-card"]');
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

/**
 * The Tesla card (12.1, AC 9): on top of the right column, its heading and
 * every row wholly inside it — the RIGHT edge is the real guard (a card of
 * auto height cannot clip its own bottom; the column overflow catches that).
 */
function expectTeslaCardHolds(state: string): string {
  const card = document
    .querySelector('[data-testid="tesla-card"]')
    ?.querySelector("section");
  expect(card, `[${state}] Tesla card missing`).toBeTruthy();
  const column = document.querySelectorAll('[data-testid="home-col"]')[1];
  expect(column.firstElementChild?.querySelector("section")).toBe(card);
  // 12.2: heading + info rows live in the navigation button; the climate
  // row is its sibling, last in the card.
  const nav = card!.querySelector(":scope > button")!;
  const body = nav.lastElementChild!;
  const rows = [
    nav.firstElementChild!,
    ...Array.from(body.children),
    card!.lastElementChild!,
  ];
  expect(rows.length, `[${state}] Tesla rows`).toBeGreaterThanOrEqual(5);
  const spare = expectInside(card!, rows, `[${state}] Tesla`);
  // The ellipsised spans (km, charge line, cabin line) must not be cut:
  // `paintedBox` clips them to their own box, so the edge check alone would
  // pass on « Habitacle -12.5° · e… » (review P2-3). Their natural widths are
  // the minimum the card needs — the figure 13.3 (292px column) will need.
  const natural: string[] = [];
  for (const span of card!.querySelectorAll<HTMLElement>(".truncate")) {
    if (!span.textContent) continue;
    expect(
      span.scrollWidth,
      `[${state}] Tesla: « ${span.textContent} » is cut (${span.scrollWidth}px in ${span.clientWidth}px)`,
    ).toBeLessThanOrEqual(span.clientWidth);
    // The TEXT's width (a Range), not the span's: a `flex-1` span stretches.
    const range = document.createRange();
    range.selectNodeContents(span);
    natural.push(
      `« ${span.textContent} » ${range.getBoundingClientRect().width.toFixed(0)}px`,
    );
  }
  // 12.2: the climate row's minimum width (fixed controls + gaps + the
  // status text at its natural width) — the figure 13.3 (292px) will need.
  const row = card!.lastElementChild as HTMLElement;
  const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
  let minRow = gap * (row.children.length - 1);
  for (const child of Array.from(row.children) as HTMLElement[]) {
    if (child.classList.contains("flex-1")) {
      const r = document.createRange();
      r.selectNodeContents(child);
      minRow += r.getBoundingClientRect().width;
    } else minRow += child.getBoundingClientRect().width;
  }
  return `[${state}] Tesla card ${card!.getBoundingClientRect().height.toFixed(1)}px high, ${spare.right.toFixed(1)}px spare on the right; natural widths: ${natural.join(", ")}; climate row needs ${minRow.toFixed(0)}px`;
}

/**
 * « Maison » in 3 columns (12.1, D1): each tile (vacuum, light, watering, at
 * ~199px) keeps everything it paints inside its own BORDER. Not its padding:
 * `TileHeader` pulls the battery 8px into the corner on purpose (`-mr-2`).
 */
function expectMaisonTilesFit(state: string): string {
  const column = document.querySelectorAll('[data-testid="home-col"]')[1];
  const cards = column.querySelectorAll("section");
  const grid = cards[cards.length - 1].lastElementChild!;
  const tiles = Array.from(grid.children);
  expect(tiles.length).toBeGreaterThanOrEqual(3);
  let minRight = Infinity;
  for (const tile of tiles) {
    const edge =
      tile.getBoundingClientRect().right -
      parseFloat(getComputedStyle(tile).borderRightWidth);
    for (const el of tile.querySelectorAll("button, span, p, svg")) {
      const right = paintedBox(el).right;
      if (!Number.isFinite(right)) continue;
      expect(
        right,
        `[${state}] Maison tile: "${el.textContent?.slice(0, 30)}" paints ${Math.ceil(right - edge)}px past the tile`,
      ).toBeLessThanOrEqual(edge + 0.5);
      minRight = Math.min(minRight, edge - right);
    }
  }
  return `[${state}] Maison tiles ${Math.round(tiles[0].getBoundingClientRect().width)}px wide, tightest ${minRight.toFixed(1)}px spare on the right`;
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
  it("Tesla waking (« Réveil de la voiture… » after « Lancer »): the climate row fits", async () => {
    const { getByRole, getByText } = render(<Home />);
    getByRole("button", { name: /^Lancer la clim à/ }).click();
    await settle();
    expect(getByText("Réveil de la voiture…")).toBeTruthy();
    expect(getByRole("button", { name: "Arrêter la clim" })).toBeTruthy();
    console.info(
      [
        ...expectFitsHeight("tesla waking"),
        expectTeslaCardHolds("tesla waking"),
      ].join("\n"),
    );
  });

  it("Tesla timed out (« Voiture injoignable », bold): the climate row fits", async () => {
    const { getByRole, findByText } = render(<Home />);
    getByRole("button", { name: /^Lancer la clim à/ }).click();
    await settle();
    // Expire the in-flight intent: the optimistic hook's deadline fires now.
    const id = "climate.parking_tesla_climatisation";
    usePendingStore.setState((st) => ({
      byId: { ...st.byId, [id]: { ...st.byId[id], expiresAt: Date.now() - 1 } },
    }));
    expect(await findByText("Voiture injoignable")).toBeTruthy();
    await settle();
    console.info(
      [
        ...expectFitsHeight("tesla timed out"),
        expectTeslaCardHolds("tesla timed out"),
      ].join("\n"),
    );
  });

  it("Tesla « Démarrage de la charge » fits its row", async () => {
    hass.tesla = "starting";
    const { getByText } = render(<Home />);
    expect(getByText("Démarrage de la charge")).toBeTruthy();
    await settle();
    console.info(
      [
        ...expectFitsHeight("tesla starting"),
        expectTeslaCardHolds("tesla starting"),
      ].join("\n"),
    );
  });

  it("Tesla « Branchée · pas de courant », the widest charging state, fits its row", async () => {
    hass.tesla = "no_power";
    const { getByText } = render(<Home />);
    expect(getByText("Branchée · pas de courant")).toBeTruthy();
    await settle();
    console.info(
      [
        ...expectFitsHeight("tesla no_power"),
        expectTeslaCardHolds("tesla no_power"),
      ].join("\n"),
    );
  });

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
        expectTeslaCardHolds("live"),
        expectMaisonTilesFit("live"),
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
        expectTeslaCardHolds("socket lost"),
        expectMaisonTilesFit("socket lost"),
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
