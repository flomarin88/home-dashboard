import { describe, it, expect } from "vitest";
import {
  trendArrow,
  trendColorClass,
  conditionCategory,
  conditionLabel,
  forecastDayLabel,
  forecastHourLabel,
  formatSunTime,
  seriesExtremes,
  extremeLabel,
  weekRangeBars,
} from "./weather-format";

describe("trendArrow", () => {
  it("maps Netatmo trend states to arrows", () => {
    expect(trendArrow("up")).toBe("↑");
    expect(trendArrow("down")).toBe("↓");
    expect(trendArrow("stable")).toBe("→");
  });
  it("empty for unknown/absent", () => {
    expect(trendArrow("unknown")).toBe("");
    expect(trendArrow(null)).toBe("");
  });
});

describe("conditionCategory", () => {
  it("maps known HA conditions", () => {
    expect(conditionCategory("sunny")).toBe("sun");
    expect(conditionCategory("cloudy")).toBe("cloud");
    expect(conditionCategory("rainy")).toBe("rain");
    expect(conditionCategory("pouring")).toBe("rain");
    expect(conditionCategory("snowy")).toBe("snow");
    expect(conditionCategory("fog")).toBe("fog");
  });
  it("falls back to thermo for unknown/absent", () => {
    expect(conditionCategory("exceptional")).toBe("thermo");
    expect(conditionCategory(null)).toBe("thermo");
  });
});

describe("trendColorClass", () => {
  it("warming = red, cooling = blue, else muted", () => {
    expect(trendColorClass("up")).toBe("text-security-alert");
    expect(trendColorClass("down")).toBe("text-accent-shutters");
    expect(trendColorClass("stable")).toBe("text-text-muted");
    expect(trendColorClass(null)).toBe("text-text-muted");
  });
});

describe("conditionLabel", () => {
  it("maps known HA conditions to French", () => {
    expect(conditionLabel("sunny")).toBe("Ensoleillé");
    expect(conditionLabel("rainy")).toBe("Pluie");
    expect(conditionLabel("snowy")).toBe("Neige");
  });
  it("em-dash for unknown/absent", () => {
    expect(conditionLabel("nope")).toBe("—");
    expect(conditionLabel(null)).toBe("—");
  });
});

describe("forecast date labels", () => {
  it("formats a valid ISO datetime (tz-independent shape)", () => {
    // Value depends on the runner tz; assert the SHAPE, not the exact hour/day.
    expect(forecastDayLabel("2026-07-17T09:00:00+00:00")).toMatch(/[a-zà-ÿ]/i);
    expect(forecastHourLabel("2026-07-17T09:00:00+00:00")).toMatch(
      /^\d{1,2} h$/,
    );
  });
  it("empty string for invalid/absent input", () => {
    expect(forecastDayLabel("not-a-date")).toBe("");
    expect(forecastDayLabel(null)).toBe("");
    expect(forecastHourLabel("nope")).toBe("");
    expect(forecastHourLabel(undefined)).toBe("");
  });

  it("formats a sun timestamp as HHhMM (TZ-agnostic shape)", () => {
    expect(formatSunTime("2026-07-17T18:12:00+00:00")).toMatch(/^\d{2}h\d{2}$/);
  });

  it("returns — for an absent or invalid sun timestamp (never blank)", () => {
    expect(formatSunTime("nope")).toBe("—");
    expect(formatSunTime(null)).toBe("—");
    expect(formatSunTime(undefined)).toBe("—");
  });
});

describe("seriesExtremes — min / max marks on the 24 h curve (Story 13.6)", () => {
  const p = (t: number, value: number | null) => ({ t, value });

  it("finds the lowest and highest points", () => {
    expect(seriesExtremes([p(1, 6), p(2, 4.8), p(3, 9.6), p(4, 7)])).toEqual({
      min: { t: 2, value: 4.8 },
      max: { t: 3, value: 9.6 },
    });
  });

  it("marks the FIRST point on a tie", () => {
    expect(seriesExtremes([p(1, 5), p(2, 9), p(3, 5), p(4, 9)])).toEqual({
      min: { t: 1, value: 5 },
      max: { t: 2, value: 9 },
    });
  });

  it("returns null for an empty or flat series (nothing to mark)", () => {
    expect(seriesExtremes([])).toBeNull();
    expect(seriesExtremes([p(1, 7)])).toBeNull();
    expect(seriesExtremes([p(1, 7), p(2, 7), p(3, 7)])).toBeNull();
  });

  it("ignores null and non-finite values", () => {
    expect(
      seriesExtremes([p(1, null), p(2, 6), p(3, Number.NaN), p(4, 8)]),
    ).toEqual({ min: { t: 2, value: 6 }, max: { t: 4, value: 8 } });
    expect(seriesExtremes([p(1, null), p(2, 6)])).toBeNull();
  });
});

describe("extremeLabel — the word rides with the colour (UX-DR14)", () => {
  it("names the mark and keeps one decimal, decimal point", () => {
    expect(extremeLabel("min", 4.8)).toBe("min 4.8°");
    expect(extremeLabel("max", 10)).toBe("max 10.0°");
    expect(extremeLabel("min", -2.04)).toBe("min −2.0°");
  });
});

describe("weekRangeBars — min→max bars on ONE scale for the week (Story 13.6)", () => {
  const d = (temperature: number | undefined, templow?: number) => ({
    temperature,
    templow,
  });

  it("places every day on the week's common scale (min of lows, max of highs)", () => {
    const out = weekRangeBars([d(10, 4), d(9, 3), d(7, 1), d(11, 5)]);
    expect(out.scaleMin).toBe(1);
    expect(out.scaleMax).toBe(11);
    // 4→10 on 1..11: left 30 %, width 60 %.
    expect(out.bars[0]).toEqual({ left: 30, width: 60 });
    // 1→7: starts at the scale's left edge.
    expect(out.bars[2]).toEqual({ left: 0, width: 60 });
    // 5→11: ends at the right edge.
    expect(out.bars[3]).toEqual({ left: 40, width: 60 });
  });

  it("a day without templow (or without temperature) gets no bar", () => {
    const out = weekRangeBars([d(10, 4), d(9), d(undefined, 2)]);
    expect(out.bars[1]).toBeNull();
    expect(out.bars[2]).toBeNull();
    // ...and does not stretch the scale with half a range.
    expect(out.scaleMin).toBe(4);
    expect(out.scaleMax).toBe(10);
  });

  it("a flat week (zero span) yields no NaN and no division by zero", () => {
    const out = weekRangeBars([d(5, 5), d(5, 5)]);
    for (const b of out.bars) {
      expect(b).not.toBeNull();
      expect(Number.isFinite(b!.left)).toBe(true);
      expect(Number.isFinite(b!.width)).toBe(true);
    }
    expect(out.bars[0]).toEqual({ left: 0, width: 0 });
  });

  it("ignores non-finite values and an inverted pair", () => {
    const out = weekRangeBars([
      d(Number.NaN, 3),
      d(8, Number.POSITIVE_INFINITY),
      d(6, 9), // templow above temperature: unreadable, no bar
      d(10, 4),
    ]);
    expect(out.bars.slice(0, 3)).toEqual([null, null, null]);
    expect(out.bars[3]).toEqual({ left: 0, width: 100 });
  });

  it("an empty week has no scale and no bars", () => {
    expect(weekRangeBars([])).toEqual({
      scaleMin: null,
      scaleMax: null,
      bars: [],
    });
  });
});
