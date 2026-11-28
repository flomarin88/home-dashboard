/**
 * Weather display helpers (Story 6.2). Pure — no forecast/schedule logic.
 */

/** Netatmo `temperature_trend` state → arrow. Unknown/absent → ''. */
export function trendArrow(state: string | null | undefined): string {
  switch (state) {
    case "up":
      return "↑";
    case "down":
      return "↓";
    case "stable":
      return "→";
    default:
      return "";
  }
}

/**
 * Trend → Tailwind text-colour class: warming (up) reads red, cooling (down)
 * reads blue (Florian, 2026-07-17); stable/unknown stay muted.
 */
export function trendColorClass(state: string | null | undefined): string {
  switch (state) {
    case "up":
      return "text-security-alert";
    case "down":
      return "text-accent-shutters";
    default:
      return "text-text-muted";
  }
}

/** HA `weather.*` condition state → French label. Unknown/absent → '—'. */
export function conditionLabel(condition: string | null | undefined): string {
  switch (condition) {
    case "sunny":
      return "Ensoleillé";
    case "clear-night":
      return "Ciel dégagé";
    case "partlycloudy":
      return "Partiellement nuageux";
    case "cloudy":
      return "Nuageux";
    case "windy":
    case "windy-variant":
      return "Venteux";
    case "rainy":
      return "Pluie";
    case "pouring":
      return "Fortes pluies";
    case "lightning":
    case "lightning-rainy":
      return "Orages";
    case "hail":
      return "Grêle";
    case "snowy":
      return "Neige";
    case "snowy-rainy":
      return "Pluie et neige";
    case "fog":
      return "Brouillard";
    case "exceptional":
      return "Exceptionnel";
    default:
      return "—";
  }
}

const DAY_FMT = new Intl.DateTimeFormat("fr-FR", { weekday: "short" });
const HOUR_FMT = new Intl.DateTimeFormat("fr-FR", {
  hour: "2-digit",
  hour12: false,
});

/** Forecast `datetime` (ISO) → short weekday (e.g. "lun."); '' if invalid. */
export function forecastDayLabel(iso: string | null | undefined): string {
  if (iso == null) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return DAY_FMT.format(d);
}

/** Forecast `datetime` (ISO) → hour label (e.g. "14 h"); '' if invalid. */
export function forecastHourLabel(iso: string | null | undefined): string {
  if (iso == null) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  // fr-FR 2-digit hour renders as "14" or "14 h" by ICU version — normalise to "14 h".
  return `${HOUR_FMT.format(d).replace(/\D/g, "")} h`;
}

const TIME_FMT = new Intl.DateTimeFormat("fr-FR", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/**
 * A timestamp sensor's ISO state (e.g. `sensor.sun_next_setting`) → local time
 * "HHhMM" (e.g. "20h12"); '—' if invalid/absent (never blank). Uses
 * `formatToParts` so the "h" separator is stable across ICU versions.
 */
export function formatSunTime(iso: string | null | undefined): string {
  if (iso == null) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const parts = TIME_FMT.formatToParts(d);
  const h = parts.find((p) => p.type === "hour")?.value ?? "";
  const m = parts.find((p) => p.type === "minute")?.value ?? "";
  return `${h}h${m}`;
}

export type ConditionCategory =
  "sun" | "cloud" | "rain" | "snow" | "fog" | "thermo";

/**
 * Maps a HA `weather.*` condition state to an icon category (for the future
 * condition icon — seam until a weather entity is mapped). Unknown → 'thermo'.
 */
export function conditionCategory(
  condition: string | null | undefined,
): ConditionCategory {
  switch (condition) {
    case "sunny":
    case "clear-night":
      return "sun";
    case "partlycloudy":
    case "cloudy":
    case "windy":
    case "windy-variant":
      return "cloud";
    case "rainy":
    case "pouring":
    case "lightning":
    case "lightning-rainy":
    case "hail":
      return "rain";
    case "snowy":
    case "snowy-rainy":
      return "snow";
    case "fog":
      return "fog";
    default:
      return "thermo";
  }
}

/** A point of the 24 h curve (same shape as `SensorHistoryChart`'s series). */
export interface CurvePoint {
  readonly t: number;
  readonly value: number | null;
}

export interface SeriesExtremes {
  readonly min: { readonly t: number; readonly value: number };
  readonly max: { readonly t: number; readonly value: number };
}

/**
 * Lowest and highest points of the 24 h curve, for the min / max marks
 * (Story 13.6, AC 2). On a tie the FIRST point wins (strict comparison).
 * `null` when there is nothing to mark: fewer than two numeric points, or a
 * flat series (min = max), where two marks on one line would say nothing.
 */
export function seriesExtremes(
  series: readonly CurvePoint[],
): SeriesExtremes | null {
  let min: { t: number; value: number } | null = null;
  let max: { t: number; value: number } | null = null;
  let count = 0;
  for (const { t, value } of series) {
    if (value == null || !Number.isFinite(value)) continue;
    count += 1;
    if (min == null || value < min.value) min = { t, value };
    if (max == null || value > max.value) max = { t, value };
  }
  if (min == null || max == null || count < 2 || min.value === max.value)
    return null;
  return { min, max };
}

/**
 * "min 4.8°" / "max 10.0°" — the WORD travels with the mark's colour
 * (UX-DR14). One decimal and a decimal point, like the rest of the app's
 * temperatures; a true minus sign (U+2212), like the room rows (13.2).
 */
export function extremeLabel(kind: "min" | "max", value: number): string {
  const v = Math.round(value * 10) / 10;
  const text = Math.abs(v).toFixed(1);
  return `${kind} ${v < 0 ? "−" : ""}${text}°`;
}

/** A day of the daily forecast, as far as the range bar needs it. */
export interface DayRange {
  readonly temperature?: number | null;
  readonly templow?: number | null;
}

export interface WeekRangeBars {
  /** The week's scale: lowest `templow`, highest `temperature`. */
  readonly scaleMin: number | null;
  readonly scaleMax: number | null;
  /** Per day, in input order: the bar's position in % of the scale, or null. */
  readonly bars: readonly ({
    readonly left: number;
    readonly width: number;
  } | null)[];
}

const finite = (n: number | null | undefined): n is number =>
  n != null && Number.isFinite(n);
const pct = (n: number) => Math.round(n * 1000) / 10;

/**
 * Min→max bars for the 7-day card on ONE scale shared by the week (Story
 * 13.6, AC 3), so a cold weekend reads as bars sitting to the left. Only a day
 * with a readable pair (both finite, low ≤ high) gets a bar and counts in the
 * scale; the others show their max alone. A flat week (zero span) puts every
 * bar at 0 with width 0 — never a division by zero, never NaN.
 */
export function weekRangeBars(days: readonly DayRange[]): WeekRangeBars {
  const readable = (d: DayRange) =>
    finite(d.temperature) && finite(d.templow) && d.templow <= d.temperature;
  const pairs = days.filter(readable);
  if (pairs.length === 0)
    return {
      scaleMin: null,
      scaleMax: null,
      bars: days.length === 0 ? [] : days.map(() => null),
    };
  const scaleMin = Math.min(...pairs.map((d) => d.templow as number));
  const scaleMax = Math.max(...pairs.map((d) => d.temperature as number));
  const span = scaleMax - scaleMin;
  return {
    scaleMin,
    scaleMax,
    bars: days.map((d) => {
      if (!readable(d)) return null;
      const lo = d.templow as number;
      const hi = d.temperature as number;
      if (span === 0) return { left: 0, width: 0 };
      return {
        left: pct((lo - scaleMin) / span),
        width: pct((hi - lo) / span),
      };
    }),
  };
}
