import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";

const state = vi.hoisted(() => ({
  connectionStatus: "connected" as string,
  temp: "13.2" as string,
  humidity: "81" as string,
  battery: "75" as string,
  trend: "down" as string,
  condition: "sunny" as string,
  // useWeather behaviours (per-test): throw like @hakit on a subscription
  // error, or return a forecast row missing `temperature`.
  throwForecast: false as boolean,
  partialForecast: false as boolean,
}));

const DAILY = vi.hoisted(() => [
  {
    datetime: "2026-07-17T00:00:00Z",
    temperature: 24,
    templow: 14,
    condition: "sunny",
  },
  {
    datetime: "2026-07-18T00:00:00Z",
    temperature: 22,
    templow: 13,
    condition: "rainy",
  },
]);
const HOURLY = vi.hoisted(() => [
  {
    datetime: "2026-07-17T10:00:00Z",
    temperature: 20,
    condition: "cloudy",
    precipitation_probability: 30,
  },
  {
    datetime: "2026-07-17T11:00:00Z",
    temperature: 21,
    condition: "rainy",
    precipitation_probability: 60,
  },
]);
// A daily row missing `temperature` — HA does not guarantee every field. Must
// render "—", never "NaN°".
const PARTIAL_DAILY = vi.hoisted(() => [
  { datetime: "2026-07-19T00:00:00Z", templow: 12, condition: "cloudy" },
]);

vi.mock("@hakit/core", () => ({
  useEntity: (id: string) => {
    const last_changed = "2026-07-16T14:00:00Z";
    if (id.includes("weather"))
      return { state: state.condition, last_changed, attributes: {} };
    if (id.includes("temperature_trend"))
      return { state: state.trend, last_changed, attributes: {} };
    if (id.includes("temperature"))
      return {
        state: state.temp,
        last_changed,
        attributes: { unit_of_measurement: "°C" },
      };
    if (id.includes("humidite"))
      return {
        state: state.humidity,
        last_changed,
        attributes: { unit_of_measurement: "%" },
      };
    if (id.includes("batterie"))
      return {
        state: state.battery,
        last_changed,
        attributes: { unit_of_measurement: "%" },
      };
    if (id.includes("sun_next"))
      return {
        state: "2026-07-17T18:12:00+00:00",
        last_changed,
        attributes: {},
      };
    return null;
  },
  useHistory: () => ({
    entityHistory: [
      { s: "12", lu: 1_752_000_000 },
      { s: "13", lu: 1_752_003_600 },
      { s: "13.2", lu: 1_752_007_200 },
    ],
    coordinates: [],
    timeline: [],
    loading: false,
  }),
  useWeather: (_id: string, opts: { type: string }) => {
    // @hakit's useWeather re-throws a forecast-subscription error during render.
    if (state.throwForecast) throw new Error("subscribe_forecast rejected");
    const daily = state.partialForecast ? PARTIAL_DAILY : DAILY;
    return {
      forecast: {
        type: opts.type,
        forecast: opts.type === "daily" ? daily : HOURLY,
      },
    };
  },
  useHass: (selector: (s: { connectionStatus: string }) => unknown) =>
    selector({ connectionStatus: state.connectionStatus }),
}));

// Recharts is only needed for its declarative shell here — stub it so the chart
// mounts (with data) without pulling ResizeObserver/canvas into jsdom.
vi.mock("recharts", () => ({
  ResponsiveContainer: ({ children }: { children: unknown }) => children,
  LineChart: ({ children }: { children: unknown }) => children,
  Line: () => null,
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
  // Rendered as a marker so D4 (no reference line on /meteo) is asserted.
  ReferenceLine: ({ y }: { y: number }) => (
    <div data-testid="ref-line" data-y={y} />
  ),
  // Rendered with its label so the min / max WORDS can be asserted (13.6).
  ReferenceDot: ({
    x,
    y,
    fill,
    label,
  }: {
    x: number;
    y: number;
    fill: string;
    label: { value: string };
  }) => (
    <span data-testid="extreme-dot" data-x={x} data-y={y} data-fill={fill}>
      {label.value}
    </span>
  ),
}));

import { WeatherDetailContent } from "./WeatherDetail";
import { weatherConfig } from "../entities";

function renderPage(cfg = weatherConfig()) {
  return render(
    <MemoryRouter initialEntries={["/meteo"]}>
      <Routes>
        <Route path="/meteo" element={<WeatherDetailContent cfg={cfg} />} />
        <Route path="/" element={<div>home-page</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  state.connectionStatus = "connected";
  state.temp = "13.2";
  state.humidity = "81";
  state.battery = "75";
  state.trend = "down";
  state.condition = "sunny";
  state.throwForecast = false;
  state.partialForecast = false;
});

describe("WeatherDetail (Story 6.2)", () => {
  it("renders Actuel (condition + temp/humidité/batterie/tendance) and the history chart", async () => {
    renderPage();
    expect(screen.getByText("Ensoleillé")).toBeInTheDocument();
    expect(screen.getByText(/13\.2\s*°C/)).toBeInTheDocument();
    expect(screen.getByText(/↓/)).toBeInTheDocument();
    expect(screen.getByText(/81\s*%/)).toBeInTheDocument(); // humidity (icon + value)
    expect(screen.getByText(/75 %/)).toBeInTheDocument(); // outdoor module battery pill
    expect(screen.getAllByText(/\d{2}h\d{2}/)).toHaveLength(2); // sunrise + sunset
    // Chart is lazy-loaded (Recharts on the route) — await its mount.
    expect(
      await screen.findByRole("img", { name: /Historique de la température/i }),
    ).toBeInTheDocument();
  });

  it("renders daily and hourly forecasts from the weather entity", () => {
    renderPage();
    expect(screen.getByText("Prévisions 7 jours")).toBeInTheDocument();
    expect(screen.getByText("Prévisions horaires")).toBeInTheDocument();
    // Daily high/low for the first day.
    expect(screen.getByText(/24°/)).toBeInTheDocument();
    expect(screen.getByText(/14°/)).toBeInTheDocument();
    // Hourly precipitation probability.
    expect(screen.getByText("30%")).toBeInTheDocument();
  });

  it('falls back to "à venir" seams when no weather entity is mapped', () => {
    renderPage({
      ...weatherConfig(),
      conditionEntityId: undefined,
      forecastEntityId: undefined,
    });
    expect(screen.getAllByText("À venir")).toHaveLength(2);
    expect(screen.queryByText("Ensoleillé")).toBeNull();
  });

  it("back link navigates home", () => {
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: /Accueil/i }));
    expect(screen.getByText("home-page")).toBeInTheDocument();
  });

  // Regression (code review 2026-07-17, P1): @hakit's useWeather re-throws a
  // forecast-subscription error during render and there is no other ErrorBoundary
  // in the app — without the tile boundary this blanks the whole kiosk (AD-6).
  it('degrades each forecast tile to "Prévisions indisponibles" when useWeather throws (no blank page)', () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    state.throwForecast = true;
    renderPage();
    // Both tiles fall back independently; the rest of the page still renders.
    expect(screen.getAllByText("Prévisions indisponibles")).toHaveLength(2);
    expect(screen.getByText(/13\.2\s*°C/)).toBeInTheDocument();
    spy.mockRestore();
  });

  // Regression (P2): a forecast row missing `temperature` must read "—", not "NaN°".
  it('renders "—" (never "NaN") for a forecast row missing temperature', () => {
    state.partialForecast = true;
    renderPage();
    expect(screen.queryByText(/NaN/)).toBeNull();
    expect(screen.getByText(/12°/)).toBeInTheDocument(); // templow still shown
  });

  // Regression (P3, AC2 "obsolescence par champ"): a stale humidity is greyed
  // independently while a fresh temperature is not.
  it("applies per-field staleness — stale humidity greyed, fresh temp not", () => {
    state.humidity = "unavailable";
    renderPage();
    expect(screen.getByText(/—\s*%/)).toHaveClass("text-stale-text");
    expect(screen.getByText(/13\.2\s*°C/)).toHaveClass("text-text");
  });

  describe("v3 grammar (Story 13.6)", () => {
    it("shares the v3 header: title, source and module battery", () => {
      renderPage();
      expect(
        screen.getByRole("heading", { name: "Météo extérieure" }),
      ).toBeInTheDocument();
      expect(screen.getByText(/Module extérieur Netatmo/)).toBeInTheDocument();
      expect(screen.getByLabelText("Batterie 75 %")).toBeInTheDocument();
    });

    it("marks min and max on the 24 h curve, with the words, and draws no reference line (D4)", async () => {
      renderPage();
      await screen.findByRole("img", { name: /Historique de la température/i });
      const dots = screen.getAllByTestId("extreme-dot");
      // History 12 → 13 → 13.2: the lowest and highest points, worded.
      expect(dots.map((d) => d.textContent)).toEqual([
        "min 12.0°",
        "max 13.2°",
      ]);
      expect(screen.queryByTestId("ref-line")).toBeNull();
    });

    it("writes each day's min and max beside a bar on the week's scale", () => {
      renderPage();
      const daily = screen.getByTestId("daily-forecast");
      const rows = within(daily).getAllByRole("listitem");
      expect(rows).toHaveLength(2);
      expect(within(rows[0]).getByText("14°")).toBeInTheDocument();
      expect(within(rows[0]).getByText("24°")).toBeInTheDocument();
      expect(within(rows[1]).getByText("13°")).toBeInTheDocument();
      expect(within(rows[1]).getByText("22°")).toBeInTheDocument();
      // Week scale 13..24: day 1 = 14→24, day 2 = 13→22.
      const bars = within(daily).getAllByTestId("range-bar");
      expect(bars).toHaveLength(2);
      expect(bars[0].style.left).toBe("9.1%");
      expect(bars[0].style.width).toBe("90.9%");
      expect(bars[1].style.left).toBe("0%");
      expect(bars[1].style.width).toBe("81.8%");
    });

    it("a day without a readable pair gets no bar, and says what it has", () => {
      state.partialForecast = true;
      renderPage();
      const daily = screen.getByTestId("daily-forecast");
      expect(within(daily).queryByTestId("range-bar")).toBeNull();
      expect(within(daily).getByText("12°")).toBeInTheDocument();
      expect(within(daily).getByText("—")).toBeInTheDocument();
    });

    it("names today « Auj. »", () => {
      const saved = DAILY[0].datetime;
      const noon = new Date();
      noon.setHours(12, 0, 0, 0);
      DAILY[0].datetime = noon.toISOString();
      try {
        renderPage();
        expect(screen.getByText("Auj.")).toBeInTheDocument();
      } finally {
        DAILY[0].datetime = saved;
      }
    });

    it("puts the 7 days ABOVE the hourly forecast (D3)", () => {
      renderPage();
      const days = screen.getByText("Prévisions 7 jours");
      const hours = screen.getByText("Prévisions horaires");
      expect(
        days.compareDocumentPosition(hours) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });
  });
});
