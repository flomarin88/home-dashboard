import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import "../index.css";
import type { AutomationRef, SceneRef } from "../entities";

/**
 * HEIGHT and WIDTH of `/automatisations` in a real engine (Story 13.3, AC 7),
 * under vitest browser mode + Playwright WebKit with compiled Tailwind.
 *
 * Two configs: the home's maximum (6 scenes, 3 automations, labels at the
 * gate's limits, long sentences) and a list longer than the page (10 + 10):
 * the page never scrolls, a card's LIST does. A guard, not a proof (desktop
 * WebKit, not iPadOS 16.6).
 */
const hass = vi.hoisted(() => ({
  connection: "connected",
  scenes: [] as SceneRef[],
  automations: [] as AutomationRef[],
}));

vi.mock("@hakit/core", () => ({
  HassConnect: () => null,
  useEntity: (id: string) => ({
    state: hass.connection === "connected" ? "off" : "unavailable",
    last_changed: "2026-11-28T22:41:00Z",
    last_updated: "2026-11-28T22:41:00Z",
    attributes: id.startsWith("automation.")
      ? {
          // Yesterday 23:41 local, whatever day the suite runs: « hier 23:41 »,
          // the widest last-run text (a fixed date read « 28 nov. » from
          // 2026-11-30 on — found in 13.4).
          last_triggered: (() => {
            const d = new Date();
            d.setDate(d.getDate() - 1);
            d.setHours(23, 41, 0, 0);
            return d.toISOString();
          })(),
        }
      : { entity_id: ["light.salon"] },
    service: new Proxy({}, { get: () => () => Promise.resolve() }),
  }),
  useHass: (
    selector: (s: { connectionStatus: string; connection: unknown }) => unknown,
  ) =>
    selector({
      connectionStatus: hass.connection,
      connection: { sendMessagePromise: () => new Promise(() => {}) },
    }),
}));
vi.mock("../entities", async (orig) => ({
  ...(await orig<typeof import("../entities")>()),
  scenesConfig: () => hass.scenes,
  automationsConfig: () => hass.automations,
}));

import { AutomationsDetailContent } from "./AutomationsDetail";
import { KioskFrame } from "../test/kiosk-frame";
import {
  expectHeaderFits,
  expectInside,
  expectStageFits,
  settle,
} from "../test/kiosk-measure";

const SENTENCE =
  "Ferme tous les volets 15 min après le coucher du soleil, sauf ceux des enfants";
const scenes = (n: number): SceneRef[] =>
  Array.from({ length: n }, (_, i) => ({
    entityId: `scene.s${i}`,
    label: `Bonne nuit la maison`.slice(0, 18) + String(i).padStart(2, "0"),
    icon: "moon",
    description:
      "Volets fermés · lumières éteintes sauf veilleuses · clim nuit",
  }));
const automations = (n: number): AutomationRef[] =>
  Array.from({ length: n }, (_, i) => ({
    entityId: `automation.a${i}`,
    label: `Volets au coucher d${String(i).padStart(2, "0")}`.slice(0, 20),
    icon: "moon",
    description: SENTENCE,
  }));

function Page() {
  return (
    <KioskFrame path="/automatisations">
      <AutomationsDetailContent />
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

/** Each list's items paint inside the list's width; returns its overflow. */
function listReport(testId: string, state: string): string {
  const list = document.querySelector<HTMLElement>(
    `[data-testid="${testId}"]`,
  )!;
  const box = list.getBoundingClientRect();
  const items = Array.from(list.children);
  // Width: every item inside the list (its right edge, painted).
  for (const item of items) {
    expectInside(
      item,
      Array.from(item.querySelectorAll(":scope > *")),
      `[${state}] ${testId} item`,
    );
    expect(item.getBoundingClientRect().right).toBeLessThanOrEqual(
      box.right + 0.5,
    );
  }
  const contentBottom = items.at(-1)!.getBoundingClientRect().bottom;
  const over = contentBottom - box.bottom;
  return `[${state}] ${testId}: ${items.length} items, list ${box.height.toFixed(0)}px high, ${over > 0.5 ? `${over.toFixed(0)}px scroll inside the card` : `${(-over).toFixed(0)}px spare`}`;
}

/**
 * With a SCROLLING list, `expectStageFits` would count the rows scrolled out
 * of view (it measures every box). What must hold then: the header and both
 * cards end above the stage padding, and each list ends inside its card.
 */
function expectCardsFit(state: string): string {
  const max = 748 - 24;
  const cards = Array.from(document.querySelectorAll("section"));
  expect(cards).toHaveLength(2);
  for (const card of cards) {
    const bottom = card.getBoundingClientRect().bottom;
    expect(bottom, `[${state}] card passes the stage`).toBeLessThanOrEqual(
      max + 0.5,
    );
    const list = card.querySelector('[data-testid$="-list"]')!;
    expect(list.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      bottom + 0.5,
    );
  }
  return `[${state}] cards end at ${cards.map((c) => c.getBoundingClientRect().bottom.toFixed(1)).join(" / ")} (max ${max})`;
}

describe("AutomationsDetail — fits 1024×748 (WebKit)", () => {
  it("the home's maximum config (6 scenes, 3 automations): no page scroll, no list scroll", async () => {
    hass.scenes = scenes(6);
    hass.automations = automations(3);
    render(<Page />);
    await settle();
    const lines = [
      expectStageFits("max home config"),
      expectHeaderFits(header(), "max home config"),
      listReport("automations-list", "max home config"),
      listReport("scenes-list", "max home config"),
    ];
    console.info(lines.join("\n"));
    for (const id of ["automations-list", "scenes-list"]) {
      const list = document.querySelector(`[data-testid="${id}"]`)!;
      const last = list.lastElementChild!.getBoundingClientRect().bottom;
      expect(last, `${id} needs a scroll`).toBeLessThanOrEqual(
        list.getBoundingClientRect().bottom + 0.5,
      );
    }
  });

  it("a list longer than the page (10 + 10): the page still fits, each LIST scrolls", async () => {
    hass.scenes = scenes(10);
    hass.automations = automations(10);
    render(<Page />);
    await settle();
    console.info(
      [
        expectCardsFit("10 + 10"),
        listReport("automations-list", "10 + 10"),
        listReport("scenes-list", "10 + 10"),
      ].join("\n"),
    );
    for (const id of ["automations-list", "scenes-list"]) {
      const list = document.querySelector<HTMLElement>(
        `[data-testid="${id}"]`,
      )!;
      expect(getComputedStyle(list).overflowY).toBe("auto");
    }
  });

  it("socket lost: « Indisponible » everywhere still fits, no list scroll", async () => {
    hass.connection = "disconnected";
    hass.scenes = scenes(6);
    hass.automations = automations(3);
    const { getAllByText } = render(<Page />);
    await settle();
    expect(getAllByText("Indisponible")).toHaveLength(9);
    for (const id of ["automations-list", "scenes-list"]) {
      const list = document.querySelector(`[data-testid="${id}"]`)!;
      expect(
        list.lastElementChild!.getBoundingClientRect().bottom,
        `${id} needs a scroll`,
      ).toBeLessThanOrEqual(list.getBoundingClientRect().bottom + 0.5);
    }
    console.info(
      [
        expectStageFits("socket lost"),
        listReport("automations-list", "socket lost"),
        listReport("scenes-list", "socket lost"),
      ].join("\n"),
    );
  });
});
