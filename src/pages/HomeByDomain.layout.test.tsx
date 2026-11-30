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
  // Story 13.3: the centre column's config (empty → the 2-column home).
  scenes: [] as import("../entities").SceneRef[],
  automations: [] as import("../entities").AutomationRef[],
}));

vi.mock("../entities", async (orig) => ({
  ...(await orig<typeof import("../entities")>()),
  scenesConfig: () => hass.scenes,
  automationsConfig: () => hass.automations,
  // Story 13.4: the 7 rooms of mock v3, every light on (« 7 allumées »).
  lights: () =>
    [
      ["bureau", "rdc"],
      ["salon", "rdc"],
      ["salle_a_manger", "rdc"],
      ["cuisine", "rdc"],
      ["parents", "etage1"],
      ["gaspard", "etage1"],
      ["nathan", "etage1"],
    ].map(([id, floor]) => ({
      entityId: `light.${id}`,
      room: "salon",
      domain: "light",
      service: "light.toggle",
      label: id,
      floor,
      kid: id === "gaspard" || id === "nathan",
    })),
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
  const lookupEntity = (id: string): ReturnType<typeof entity> | null => {
    // Story 13.3: scenes undoable (they list entities), automations
    // suspended (the widest pill) and last run yesterday (the widest text).
    if (id.startsWith("scene.") || id.startsWith("script."))
      return entity("2026-11-28T22:00:00Z", { entity_id: ["light.salon"] });
    if (id.startsWith("automation."))
      return entity("off", {
        // Yesterday 23:41 local, whatever day the suite runs: « hier 23:41 »,
        // the widest last-run text (a fixed date read « 28 nov. » from
        // 2026-11-30 on — found in 13.4).
        last_triggered: (() => {
          const d = new Date();
          d.setDate(d.getDate() - 1);
          d.setHours(23, 41, 0, 0);
          return d.toISOString();
        })(),
      });
    if (id.includes("parking_tesla")) {
      const v = tesla(id);
      return v === undefined ? null : entity(v);
    }
    // Before the room branch: the module batteries are also
    // `sensor.interieur_*` and must stay visible in the maximum content.
    // The camera batteries at 100 %, the widest value (Story 4.2).
    if (id === "sensor.entree_batterie" || id === "sensor.jardin_batterie")
      return entity("100");
    // The room modules at 100 %, the widest pill: the room name must still
    // be whole beside it (« Gaspard » was cut at 80 %, review 13.3).
    if (/interieur_thermometre_.*_batterie/.test(id)) return entity("100");
    if (id.includes("batterie")) return entity("80");
    // Story 4.2: both cameras up, the Entrée detecting a person right now.
    if (id.startsWith("camera.")) return entity("idle");
    if (id === "binary_sensor.entree_personne") return entity("on");
    if (id === "binary_sensor.jardin_personne") return entity("off");
    if (id.startsWith("sensor.interieur")) {
      if (!hass.roomsOnline) return entity("unavailable");
      if (hass.unseen && id.includes(hass.unseen)) return entity("unavailable");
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
  };
  return {
    useEntity: lookupEntity,
    useHass: (
      selector: (s: {
        connectionStatus: string;
        connection: unknown;
        entities: Record<string, unknown>;
      }) => unknown,
    ) =>
      selector({
        connectionStatus: hass.connection,
        // Story 13.4: the lights group reads `entities[id].state`.
        entities: new Proxy(
          {},
          {
            get: (_, id) =>
              typeof id === "string" ? lookupEntity(id) : undefined,
          },
        ),
        // A scene launch never resolves: « Lancement… » stays for the measure.
        connection: { sendMessagePromise: () => new Promise(() => {}) },
      }),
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
  hass.scenes = [];
  hass.automations = [];
  hass.tesla = "charging";
  hass.roomsOnline = true;
  hass.connection = "connected";
  hass.unseen = "";
});
// `globals: false` → Testing Library does not auto-clean between tests.
afterEach(cleanup);

/**
 * Height: each column holds its content, nothing passes the stage padding.
 * `cols`: 2 (empty centre config) or 3 (Story 13.3).
 */
function expectFitsHeight(state: string, cols = 2) {
  const grid = document.querySelector('[data-testid="home-grid"]')!;
  // CSS really applied (else every height is meaningless and the test would
  // pass on an empty layout): the gap token and a fixed room-row height.
  expect(getComputedStyle(grid).rowGap).toBe("14px");
  const firstRow = roomRow("Parents");
  // 72 since 13.4 (lever 3 of D1: the lights tile under Ambiance; the row's
  // content is 64px — 22 + 22 + 16 + 2 × 2 — so nothing is lost).
  expect(firstRow.getBoundingClientRect().height).toBe(72);

  const report: string[] = [];
  const columns = Array.from(
    document.querySelectorAll('[data-testid="home-col"]'),
  );
  expect(columns).toHaveLength(cols);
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
  // Every card holds its own content (13.4): the Ambiance card is `flex-1
  // min-h-0` ABOVE the summary-tile row, so it could shrink and let its room
  // rows run under the tile — the column bottom alone would never see it.
  for (const [i, col] of columns.entries()) {
    for (const card of col.querySelectorAll("section")) {
      const content = card.lastElementChild!;
      const inner =
        lowestDescendantBottom(content) +
        parseFloat(getComputedStyle(card).paddingBottom);
      const bottom = card.getBoundingClientRect().bottom;
      const title = card.querySelector("h2, h3")?.textContent ?? "?";
      expect(
        inner,
        `[${state}] column ${i} « ${title} »: content ${Math.ceil(inner - bottom)}px past the card`,
      ).toBeLessThanOrEqual(bottom + 0.5);
      report.push(
        `[${state}] column ${i} « ${title} »: ${(bottom - inner).toFixed(1)}px spare inside the card`,
      );
    }
  }
  // The lights summary tile (13.4, D1): inside its column, nothing cut (the
  // widest live count « 7 allumées », or « Hors ligne »), a 48px action.
  const tile = document.querySelector<HTMLElement>(
    '[data-testid="lights-summary"]',
  );
  expect(tile, `[${state}] lights summary missing`).toBeTruthy();
  const tileBox = tile!.getBoundingClientRect();
  const leftCol = columns[0].getBoundingClientRect();
  expect(tileBox.left).toBeGreaterThanOrEqual(leftCol.left - 0.5);
  expect(tileBox.right).toBeLessThanOrEqual(leftCol.right + 0.5);
  expect(tileBox.bottom).toBeLessThanOrEqual(leftCol.bottom + 0.5);
  for (const el of tile!.querySelectorAll<HTMLElement>("span, button")) {
    if (el.classList.contains("sr-only") || !el.textContent) continue;
    expect(cutText(el), `[${state}] lights summary`).toBe("");
  }
  const action = tile!.querySelector('button[aria-label^="Éteindre"]')!;
  expect(action.getBoundingClientRect().height).toBeGreaterThanOrEqual(48);
  report.push(
    `[${state}] lights summary ${tileBox.height.toFixed(1)}px high: « ${tile!.textContent} »`,
  );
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
  const column = rightColumn();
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
 * « Maison » (12.1, D1): each tile (vacuum and watering since 13.4, the light
 * having left for the summary tile under Ambiance) keeps everything it paints
 * inside its own BORDER. Not its padding:
 * `TileHeader` pulls the battery 8px into the corner on purpose (`-mr-2`).
 */
function expectMaisonTilesFit(state: string): string {
  const column = rightColumn();
  const cards = column.querySelectorAll("section");
  const grid = cards[cards.length - 1].lastElementChild!;
  const tiles = Array.from(grid.children);
  // 13.4: 2 tiles (was ≥ 3 with the light) — the light moved, by design.
  expect(tiles.length).toBe(2);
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

/** The right column: the 2nd of 2, or the 3rd of 3 (Story 13.3). */
function rightColumn() {
  const columns = document.querySelectorAll('[data-testid="home-col"]');
  return columns[columns.length - 1];
}

function roomRow(label: string) {
  const name = Array.from(document.querySelectorAll("button span")).find(
    (el) => el.textContent === label,
  );
  return name!.closest("button")!;
}

/**
 * Width of the three-level room row (13.2, D1): left cells (name, CO₂ pill,
 * humidity / dB / battery) and right cells (temperature + arrow, gap text or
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

    // The room name is never ellipsised, battery pill included (review 13.3:
    // « Gaspard » 57px in 52px).
    const name = Array.from(row.querySelectorAll<HTMLElement>("span")).find(
      (el) => el.textContent === label,
    )!;
    expect(cutText(name), `[${state}] ${label}: name cut`).toBe("");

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
    // and the bedrooms their battery pill (line 3 at full width).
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

// ---------------------------------------------------------------- Story 13.3

/**
 * The longest config the gate admits (AC 9, `SCENE_LABEL_MAX` = 20 and
 * `AUTOMATION_LABEL_MAX` = 20): every scene name wraps on two lines, every
 * automation name fills its line. Real words, not « xxxx »: the widths of
 * real French text are what the kiosk will show.
 */
const MAX_SCENES: import("../entities").SceneRef[] = [
  ["bonjour", "Petit déjeuner calme", "sun"],
  ["a_table", "À table tout le monde", "plate"],
  ["film", "Soirée film au salon", "film"],
  ["bonne_nuit", "Bonne nuit la maison", "moon"],
  ["je_pars", "Je pars pour la journée".slice(0, 20), "door"],
  ["je_rentre", "Je rentre à la maison".slice(0, 20), "home"],
].map(([id, label, icon]) => ({
  entityId: `scene.${id}`,
  label: label.slice(0, 20),
  icon: icon as import("../entities").SceneIcon,
  description: "Volets fermés · lumières éteintes · clim nuit",
}));
const MAX_AUTOMATIONS: import("../entities").AutomationRef[] = [
  ["volets_soir", "Volets au coucher du so", "moon"],
  ["clim_nuit", "Clim nuit des chambres", "snow"],
  ["vacances", "Simulation de présence", "plane"],
].map(([id, label, icon]) => ({
  entityId: `automation.${id}`,
  label: label.slice(0, 20),
  icon: icon as import("../entities").SceneIcon,
  description: "Ferme tous les volets 15 min après le coucher du soleil",
}));

/** Text wider than its own box (a Range, never scrollWidth), or "". */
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
 * The centre column (13.3, AC 3, 5, 9): six scene buttons of at least 76px,
 * each painting inside itself; at most three automation rows, each painting
 * inside its row; no text cut anywhere in the column.
 */
function expectCentreHolds(state: string): string {
  const column = document.querySelectorAll('[data-testid="home-col"]')[1];
  const buttons = Array.from(
    column.querySelectorAll<HTMLElement>('[data-testid="scenes-card"] button'),
  );
  expect(buttons, `[${state}] scene buttons`).toHaveLength(6);
  let sceneSpare = Infinity;
  for (const b of buttons) {
    expect(b.getBoundingClientRect().height).toBeGreaterThanOrEqual(76);
    const spare = expectInside(b, Array.from(b.children), `[${state}] scene`);
    sceneSpare = Math.min(sceneSpare, spare.bottom, spare.right);
  }
  const rows = Array.from(column.querySelectorAll("li"));
  expect(rows, `[${state}] automation rows`).toHaveLength(3);
  let rowSpare = Infinity;
  for (const li of rows) {
    const spare = expectInside(
      li,
      Array.from(li.children),
      `[${state}] automation`,
    );
    rowSpare = Math.min(rowSpare, spare.right);
    const pill = li.querySelector("button")!;
    expect(pill.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
  }
  const cuts = Array.from(column.querySelectorAll<HTMLElement>("span"))
    .filter(
      (el) =>
        el.children.length === 0 &&
        el.textContent?.trim() &&
        !el.closest(".sr-only"),
    )
    .map(cutText)
    .filter(Boolean);
  expect(cuts, `[${state}] centre text cut`).toEqual([]);
  return `[${state}] centre: scene buttons ${sceneSpare.toFixed(1)}px tightest spare, automation rows ${rowSpare.toFixed(1)}px on the right`;
}

/**
 * The narrow climate row (13.3, D1): the status (« Réveil de la voiture… »,
 * « Voiture injoignable ») wraps beside −/+, never cut; the launch button
 * spans the card.
 */
function expectNarrowClimate(state: string): string {
  const card = document
    .querySelector('[data-testid="tesla-card"]')!
    .querySelector("section")!;
  const status = card.querySelector<HTMLElement>('[role="status"]')!;
  expect(cutText(status), `[${state}] Tesla status cut`).toBe("");
  const range = document.createRange();
  range.selectNodeContents(status);
  const lines = Math.round(
    range.getBoundingClientRect().height /
      parseFloat(getComputedStyle(status).lineHeight),
  );
  const launch = card.lastElementChild!.lastElementChild as HTMLElement;
  expect(launch.tagName).toBe("BUTTON");
  expect(cutText(launch), `[${state}] Tesla launch cut`).toBe("");
  return `[${state}] Tesla narrow: « ${status.textContent} » on ${lines} line(s) in ${status.getBoundingClientRect().width.toFixed(0)}px; « ${launch.textContent} »`;
}

describe("HomeByDomain in 3 columns (Story 13.3) — fits 1024×748 (WebKit)", () => {
  beforeEach(() => {
    hass.scenes = MAX_SCENES;
    hass.automations = MAX_AUTOMATIONS;
  });

  it("the config gate admits this maximum config (else the test proves nothing)", async () => {
    const { assertScenesConfig } = await import("../entities");
    expect(() => assertScenesConfig(MAX_SCENES, MAX_AUTOMATIONS)).not.toThrow();
    for (const s of MAX_SCENES) expect(s.label).toHaveLength(20);
    for (const a of MAX_AUTOMATIONS) expect(a.label).toHaveLength(20);
  });

  it("uses the 312 · 1fr · 292 template: the centre is 344px", async () => {
    render(<Home />);
    await settle();
    const widths = Array.from(
      document.querySelectorAll('[data-testid="home-col"]'),
    ).map((c) => c.getBoundingClientRect().width);
    expect(widths).toEqual([312, 344, 292]);
  });

  it("every scene « Lancement… », automations suspended, live: all three columns hold", async () => {
    const { getAllByRole, getAllByText } = render(<Home />);
    for (const b of getAllByRole("button", { name: /^Lancer la scène/ }))
      b.click();
    await settle();
    expect(getAllByText("Lancement…")).toHaveLength(6);
    expect(getAllByText("Suspendue")).toHaveLength(3);
    expect(getAllByText("Dernière : hier 23:41")).toHaveLength(3);
    console.info(
      [
        ...expectFitsHeight("3 cols live", 3),
        expectCentreHolds("3 cols live"),
        expectTeslaCardHolds("3 cols live"),
        expectNarrowClimate("3 cols live"),
        expectMaisonTilesFit("3 cols live"),
        expectOutdoorCardHolds("3 cols live"),
      ].join("\n"),
    );
  });

  it("Tesla waking (« Réveil de la voiture… »): the narrow climate row holds", async () => {
    const { getByRole, getByText } = render(<Home />);
    getByRole("button", { name: /^Lancer la clim à/ }).click();
    await settle();
    expect(getByText("Réveil de la voiture…")).toBeTruthy();
    console.info(
      [
        ...expectFitsHeight("3 cols tesla waking", 3),
        expectTeslaCardHolds("3 cols tesla waking"),
        expectNarrowClimate("3 cols tesla waking"),
      ].join("\n"),
    );
  });

  it("Tesla timed out (« Voiture injoignable », bold): the narrow climate row holds", async () => {
    const { getByRole, findByText } = render(<Home />);
    getByRole("button", { name: /^Lancer la clim à/ }).click();
    await settle();
    const id = "climate.parking_tesla_climatisation";
    usePendingStore.setState((st) => ({
      byId: { ...st.byId, [id]: { ...st.byId[id], expiresAt: Date.now() - 1 } },
    }));
    expect(await findByText("Voiture injoignable")).toBeTruthy();
    await settle();
    console.info(
      [
        ...expectFitsHeight("3 cols tesla timed out", 3),
        expectTeslaCardHolds("3 cols tesla timed out"),
        expectNarrowClimate("3 cols tesla timed out"),
      ].join("\n"),
    );
  });

  it.each(["starting", "no_power"] as const)(
    "Tesla charging state %s fits the 292px card",
    async (state) => {
      hass.tesla = state;
      render(<Home />);
      await settle();
      console.info(
        [
          ...expectFitsHeight(`3 cols tesla ${state}`, 3),
          expectTeslaCardHolds(`3 cols tesla ${state}`),
          expectMaisonTilesFit(`3 cols tesla ${state}`),
        ].join("\n"),
      );
    },
  );

  it("rooms offline after a value: the left column is unchanged and holds", async () => {
    const { rerender, getAllByText } = render(<Home />);
    hass.roomsOnline = false;
    rerender(<Home />);
    expect(getAllByText(/dernière donnée/).length).toBeGreaterThanOrEqual(4);
    await settle();
    console.info(
      [
        ...expectFitsHeight("3 cols rooms offline", 3),
        ...expectRoomRowsFitWidth("3 cols rooms offline"),
      ].join("\n"),
    );
  });

  it("socket lost: scenes and pills « Indisponible », every tile stale, still fits", async () => {
    const { rerender, getAllByText } = render(<Home />);
    hass.connection = "disconnected";
    rerender(<Home />);
    await settle();
    // 6 scene buttons + 3 pills, all in words.
    expect(getAllByText("Indisponible")).toHaveLength(9);
    console.info(
      [
        ...expectFitsHeight("3 cols socket lost", 3),
        expectCentreHolds("3 cols socket lost"),
        expectTeslaCardHolds("3 cols socket lost"),
        expectNarrowClimate("3 cols socket lost"),
        expectMaisonTilesFit("3 cols socket lost"),
        expectOutdoorCardHolds("3 cols socket lost"),
      ].join("\n"),
    );
  });
});
