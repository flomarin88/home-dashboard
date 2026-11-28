import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, cleanup, fireEvent } from "@testing-library/react";
import "../index.css";

/**
 * /agenda in a real engine (Story 13.6, AC 6-8; extends the 13.1 guard, TD-9).
 * `npm run test:layout` — vitest browser mode + Playwright WebKit, compiled
 * Tailwind, 1024×748 (vitest.layout.config.ts).
 *
 * MAXIMUM known content, per view:
 * - Jour: 8 events (one all-day), long titles, the longest calendar name;
 * - Semaine: three long events every day, five on one day (3 cards + "+2");
 * - Mois: four events on every day of the month (2 chips + "+2" per cell);
 * - each view once more OFFLINE, where the stamp takes a line of its own.
 * The header row is measured in every view, and its slack must also absorb
 * the LONGEST period label the calendar can produce (not only today's).
 *
 * Events are built around the real "now": the browser clock is not faked.
 * A guard, not a proof: desktop WebKit, not iPadOS 16.6, no SF Pro.
 */

type Ev = {
  summary: string;
  start: Date;
  end: Date;
  allDay: boolean;
  calendarId: string;
};

const read = vi.hoisted(() => ({
  events: [] as Ev[],
  isStale: false,
  loading: false,
  since: "2026-11-28T08:00:00.000Z" as string | undefined,
  unreadable: false,
}));

vi.mock("../hakit/useCalendarEvents", () => ({
  useCalendarEvents: () => read,
}));

import { AgendaDetail } from "./AgendaDetail";
import { KioskFrame } from "../test/kiosk-frame";
import {
  expectHeaderFits,
  expectInside,
  expectStageFits,
  settle,
} from "../test/kiosk-measure";

const CALS = [
  "calendar.vacances_scolaires",
  "calendar.anniversaires",
  "calendar.chats",
  "calendar.jours_feries",
];
const LONG = [
  "Réunion parents-professeurs de Gaspard au collège",
  "Rendez-vous vétérinaire — rappel vaccin des chats",
  "Anniversaire de Mamie, apporter le gâteau",
  "Piscine Nathan, sac et bonnet",
];

function at(day: Date, h: number, min = 0): Date {
  const d = new Date(day);
  d.setHours(h, min, 0, 0);
  return d;
}

function dayEvents(day: Date, n: number): Ev[] {
  return Array.from({ length: n }, (_, i) =>
    i === 0
      ? {
          summary: LONG[2],
          start: at(day, 0),
          end: at(new Date(day.getTime() + 86_400_000), 0),
          allDay: true,
          calendarId: CALS[0], // "Vacances scolaires": the longest name
        }
      : {
          summary: LONG[i % LONG.length],
          start: at(day, 7 + i, 15),
          end: at(day, 8 + i),
          allDay: false,
          calendarId: CALS[i % CALS.length],
        },
  );
}

/** Every day from 35 days back to 35 days ahead, `n` events each. */
function everyDay(n: number, bigDay?: number): Ev[] {
  const today = new Date();
  const out: Ev[] = [];
  for (let k = -35; k <= 35; k++) {
    const d = new Date(today);
    d.setDate(d.getDate() + k);
    out.push(...dayEvents(d, k === 0 && bigDay ? bigDay : n));
  }
  return out;
}

function Agenda() {
  return (
    <KioskFrame path="/agenda">
      <AgendaDetail />
    </KioskFrame>
  );
}

beforeEach(() => {
  read.events = [];
  read.isStale = false;
  read.loading = false;
  read.unreadable = false;
});
afterEach(cleanup);

function header(): Element {
  return Array.from(document.querySelectorAll("button"))
    .find((b) => /Accueil/.test(b.textContent ?? ""))!
    .closest("div")!;
}

/**
 * The header's slack must absorb the LONGEST label of the current unit, not
 * just today's: the label span grows with its text (min-w-[170px]).
 */
function expectLongestLabelFits(candidates: string[], state: string): string {
  const label = header().querySelector(".min-w-\\[170px\\]") as HTMLElement;
  const spacer = header().querySelector(":scope > .flex-1")!;
  const slack = spacer.getBoundingClientRect().width;
  const now = label.getBoundingClientRect().width;
  const floor = parseFloat(getComputedStyle(label).minWidth);
  let widest = 0;
  let widestText = "";
  for (const text of candidates) {
    const probe = label.cloneNode() as HTMLElement;
    probe.textContent = text;
    probe.style.position = "absolute";
    probe.style.visibility = "hidden";
    label.parentElement!.appendChild(probe);
    const w = probe.getBoundingClientRect().width;
    probe.remove();
    if (w > widest) {
      widest = w;
      widestText = text;
    }
  }
  // The label span is `min-w-[170px]`: a label within it costs nothing; one
  // past it grows the span by the difference, which the slack must absorb.
  const growth = Math.max(0, widest - now);
  expect(
    growth,
    `[${state}] "${widestText}" needs ${growth.toFixed(1)}px more, the header has ${slack.toFixed(1)}px`,
  ).toBeLessThanOrEqual(slack);
  return `[${state}] widest label "${widestText}" ${widest.toFixed(1)}px (span floor ${floor}px), ${(slack - growth).toFixed(1)}px of slack left`;
}

/**
 * Why the offline stamp has its own line: it would need its width plus the
 * row gap inside the header, which must stay within the slack PLUS the room
 * the widest label can claim. Logged so the code comment stays a measure.
 */
function stampVersusSlack(): string {
  const stamp = Array.from(document.querySelectorAll(".rounded-full")).find(
    (el) => /Hors ligne/.test(el.textContent ?? ""),
  )!;
  const spacer = header().querySelector(":scope > .flex-1")!;
  const need = stamp.getBoundingClientRect().width + 12; // + gap-3
  const slack = spacer.getBoundingClientRect().width;
  return `[stamp] "${stamp.textContent}" needs ${need.toFixed(1)}px in the header row, which has ${slack.toFixed(1)}px of slack`;
}

const LABELS = {
  jour: ["mercredi 30 septembre", "dimanche 31 décembre"],
  semaine: ["27 sept. – 3 oct.", "29 déc. – 4 janv."],
  mois: ["septembre 2026", "décembre 2026"],
};

async function show(view: "Jour" | "Semaine" | "Mois") {
  const utils = render(<Agenda />);
  if (view !== "Jour") fireEvent.click(utils.getByRole("tab", { name: view }));
  await settle();
  return utils;
}

for (const offline of [false, true]) {
  const tag = offline ? " — offline" : "";
  describe(`AgendaDetail${tag} — fits 1024×748 with the maximum known content (WebKit)`, () => {
    beforeEach(() => {
      read.isStale = offline;
    });

    it(`Jour: 8 events, each card whole${tag}`, async () => {
      read.events = everyDay(8);
      const { getAllByTestId } = await show("Jour");
      const cards = getAllByTestId("event-card");
      expect(cards).toHaveLength(8);
      const list = cards[0].closest("ul")!;
      const spare = expectInside(list, cards, `[jour${tag}] list`);
      console.info(
        [
          expectStageFits(`jour${tag}`),
          expectHeaderFits(header(), `jour${tag}`),
          expectLongestLabelFits(LABELS.jour, `jour${tag}`),
          `[jour${tag}] cards: ${spare.bottom.toFixed(1)}px spare below the last, ${spare.right.toFixed(1)}px right`,
          ...(offline ? [stampVersusSlack()] : []),
        ].join("\n"),
      );
    });

    it(`Semaine: 3 readable cards per row, "+2" on the busy day${tag}`, async () => {
      read.events = everyDay(3, 5);
      const { getAllByTestId, getByText } = await show("Semaine");
      expect(getByText("+2")).toBeTruthy();
      const rows = getAllByTestId("week-events");
      expect(rows).toHaveLength(7);
      const report: string[] = [];
      let minWidth = Infinity;
      let minSpare = Infinity;
      for (const row of rows) {
        const items = Array.from(row.children);
        const spare = expectInside(
          row.parentElement!,
          items,
          `[semaine${tag}] row`,
        );
        minSpare = Math.min(minSpare, spare.bottom);
        for (const card of row.querySelectorAll('[data-testid="event-card"]')) {
          const w = card.getBoundingClientRect().width;
          minWidth = Math.min(minWidth, w);
          // Readable: the calendar name, the time and a few words of title.
          expect(
            w,
            `[semaine${tag}] a card is squeezed to ${w.toFixed(1)}px`,
          ).toBeGreaterThanOrEqual(160);
        }
      }
      report.push(
        `[semaine${tag}] narrowest card ${minWidth.toFixed(1)}px (min 160), ${minSpare.toFixed(1)}px spare below the cards`,
      );
      console.info(
        [
          expectStageFits(`semaine${tag}`),
          expectHeaderFits(header(), `semaine${tag}`),
          expectLongestLabelFits(LABELS.semaine, `semaine${tag}`),
          ...report,
        ].join("\n"),
      );
    });

    it(`Mois: dense cells keep their chips and "+N" inside${tag}`, async () => {
      read.events = everyDay(4);
      const { getAllByText } = await show("Mois");
      expect(getAllByText("+2").length).toBeGreaterThanOrEqual(28);
      const grid = document.querySelector(".grid-rows-6")!;
      let minSpare = Infinity;
      for (const cell of grid.children) {
        if (!cell.children.length) continue; // outside the month
        const spare = expectInside(
          cell,
          Array.from(cell.children),
          `[mois${tag}] cell`,
        );
        minSpare = Math.min(minSpare, spare.bottom);
      }
      console.info(
        [
          expectStageFits(`mois${tag}`),
          expectHeaderFits(header(), `mois${tag}`),
          expectLongestLabelFits(LABELS.mois, `mois${tag}`),
          `[mois${tag}] tightest cell: ${minSpare.toFixed(1)}px spare below its content`,
        ].join("\n"),
      );
    });
  });
}
