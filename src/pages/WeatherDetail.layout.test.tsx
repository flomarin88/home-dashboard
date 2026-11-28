import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import "../index.css";

/**
 * /meteo in a real engine (Story 13.6, AC 7-8; extends the 13.1 guard, TD-9).
 * `npm run test:layout` — vitest browser mode + Playwright WebKit, compiled
 * Tailwind, 1024×748 (vitest.layout.config.ts).
 *
 * MAXIMUM known content: the widest condition label ("Partiellement
 * nuageux"), a two-digit negative temperature with its arrow, 8 hours and 7
 * days each with a rain chance of 100 %, a three-character low ("-12°"), and
 * a 24 h curve whose max is the LAST point (the usual afternoon case, label at
 * the right edge) and whose min is the FIRST (label at the left edge, at the
 * bottom of the axis).
 *
 * A guard, not a proof: desktop WebKit, not iPadOS 16.6, no SF Pro.
 */

const hass = vi.hoisted(() => ({ connection: "connected" }));

vi.mock("@hakit/core", () => {
  const last_changed = "2026-11-28T08:15:00Z";
  const entity = (state: string, attributes: Record<string, unknown> = {}) => ({
    state,
    last_changed,
    last_updated: last_changed,
    attributes,
  });
  // 24 hourly points, 2026-11-27 15:00 → 2026-11-28 14:00 (seconds). Min at
  // the first point, max at the last: both labels sit at a plot edge.
  const start = Date.UTC(2026, 10, 27, 14) / 1000;
  const values = [
    -12.4, -11.8, -11, -10.5, -10.1, -9.8, -9.6, -9.9, -10.2, -10.4, -10.3, -10,
    -9.5, -9, -8.2, -7.5, -6.9, -6.1, -5.4, -4.8, -4.1, -3.6, -3.2, -2.6,
  ];
  const history = values.map((v, i) => ({
    s: String(v),
    lu: start + i * 3600,
  }));
  const hourly = Array.from({ length: 8 }, (_, i) => ({
    datetime: new Date(Date.UTC(2026, 10, 28, 14 + i)).toISOString(),
    condition: "snowy-rainy",
    temperature: -12 + i,
    precipitation_probability: 100,
  }));
  const daily = Array.from({ length: 7 }, (_, i) => ({
    datetime: new Date(Date.UTC(2026, 10, 28 + i, 11)).toISOString(),
    condition: "snowy-rainy",
    temperature: 3 + i,
    templow: -12 + i,
    precipitation_probability: 100,
  }));
  return {
    // Bound by `../hakit` (HakitProvider) even though the page never mounts
    // it: browser-mode ESM checks every imported name.
    HassConnect: () => null,
    useEntity: (id: string) => {
      if (id.startsWith("weather.")) return entity("partlycloudy");
      if (id.includes("temperature_trend")) return entity("down");
      if (id.includes("temperature"))
        return entity("-12.4", { unit_of_measurement: "°C" });
      if (id.includes("humidite"))
        return entity("100", { unit_of_measurement: "%" });
      if (id.includes("batterie"))
        return entity("100", { unit_of_measurement: "%" });
      if (id.includes("sun_next")) return entity("2026-11-28T16:58:00+00:00");
      return null;
    },
    useHass: (selector: (s: { connectionStatus: string }) => unknown) =>
      selector({ connectionStatus: hass.connection }),
    useHistory: () => ({
      entityHistory: history,
      coordinates: [],
      timeline: [],
      loading: false,
    }),
    useWeather: (_id: string, opts: { type: string }) => ({
      forecast: {
        type: opts.type,
        forecast: opts.type === "daily" ? daily : hourly,
      },
    }),
  };
});

import { WeatherDetailContent } from "./WeatherDetail";
import { weatherConfig } from "../entities";
import { KioskFrame } from "../test/kiosk-frame";
import {
  expectHeaderFits,
  expectInside,
  expectStageFits,
  settle,
} from "../test/kiosk-measure";

function Meteo() {
  return (
    <KioskFrame path="/meteo">
      <WeatherDetailContent cfg={weatherConfig()} />
    </KioskFrame>
  );
}

beforeEach(() => {
  hass.connection = "connected";
});
afterEach(cleanup);

/** The page header: the row holding the « Accueil » button. */
function header() {
  return Array.from(document.querySelectorAll("button"))
    .find((b) => /Accueil/.test(b.textContent ?? ""))!
    .closest("div")!;
}

/** Every card holds its content (a clipped row would still "fit" the page). */
function expectCardsHold(state: string): string[] {
  const report: string[] = [];
  for (const card of document.querySelectorAll("section")) {
    // Every element of the card, the chart's wrapper included but not
    // Recharts' internals (its hidden tooltip box is positioned freely).
    const items = Array.from(card.querySelectorAll("*")).filter(
      (el) => !el.parentElement?.closest('[data-testid="weather-chart"]'),
    );
    const spare = expectInside(card, items, `[${state}] card`);
    report.push(
      `[${state}] card "${card.querySelector("h2")?.textContent}": ${spare.bottom.toFixed(1)}px spare below, ${spare.right.toFixed(1)}px right`,
    );
  }
  return report;
}

async function renderSettled() {
  const utils = render(<Meteo />);
  // The chart is lazy (Recharts on the route): wait for its marks.
  await utils.findByText("max −2.6°", {}, { timeout: 5000 });
  await settle();
  return utils;
}

describe("WeatherDetail — fits 1024×748 with the maximum known content (WebKit)", () => {
  it("8 hours, 7 days, worst-case labels: no scroll, cards hold, header fits", async () => {
    const { getAllByRole, getByTestId } = await renderSettled();
    expect(
      getAllByRole("listitem").filter((li) =>
        getByTestId("daily-forecast").contains(li),
      ),
    ).toHaveLength(7);
    expect(document.body.textContent).toMatch(/Partiellement nuageux/);
    console.info(
      [
        expectStageFits("meteo"),
        expectHeaderFits(header(), "meteo"),
        ...expectCardsHold("meteo"),
      ].join("\n"),
    );
  });

  it("the min / max labels are painted inside the chart, never clipped", async () => {
    await renderSettled();
    const svg = document.querySelector(
      '[data-testid="weather-chart"] svg.recharts-surface',
    )!;
    const box = svg.getBoundingClientRect();
    const report: string[] = [];
    for (const word of ["min −12.4°", "max −2.6°"]) {
      const text = Array.from(svg.querySelectorAll("text")).find(
        (t) => t.textContent === word,
      );
      expect(text, `${word} not drawn`).toBeTruthy();
      const r = text!.getBoundingClientRect();
      expect(r.left, `${word} clipped left`).toBeGreaterThanOrEqual(
        box.left - 0.5,
      );
      expect(r.right, `${word} clipped right`).toBeLessThanOrEqual(
        box.right + 0.5,
      );
      expect(r.top, `${word} clipped top`).toBeGreaterThanOrEqual(
        box.top - 0.5,
      );
      expect(r.bottom, `${word} clipped bottom`).toBeLessThanOrEqual(
        box.bottom + 0.5,
      );
      report.push(
        `${word}: ${(r.left - box.left).toFixed(1)}px from left, ${(box.right - r.right).toFixed(1)}px from right, ${(r.top - box.top).toFixed(1)}px from top, ${(box.bottom - r.bottom).toFixed(1)}px from bottom`,
      );
    }
    console.info(report.join("\n"));
  });
});
