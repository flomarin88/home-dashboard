import { SALON_TARGET_C } from "../config";
import type { Floor } from "../entities";

/**
 * Pure helpers for the home room row's reference, gap and trend (UX-DR34,
 * Story 13.2) — no React, tested alone, like `room-sensor-format.ts`.
 *
 * Gap = temperature − reference. The reference is the A/C setpoint upstairs,
 * the fixed `SALON_TARGET_C` downstairs (no A/C on the RDC). The gap is
 * rounded to 0.1° BEFORE it is banded, so the colour always agrees with the
 * text shown ("+0.5°" is neutral, never warm).
 */

export type GapLevel = "neutral" | "warm" | "hot" | "cool";

/** Round to one decimal (the displayed precision). */
const round1 = (n: number) => Math.round(n * 10) / 10;

/** ±0.5 neutral; (+0.5, +2] warm; > +2 hot; < −0.5 cool — bounds inclusive. */
export function gapLevel(gap: number): GapLevel {
  const g = round1(gap);
  if (g > 2) return "hot";
  if (g > 0.5) return "warm";
  if (g < -0.5) return "cool";
  return "neutral";
}

// Literal classes only (Tailwind v4 sees no interpolated names).
const GAP_TEXT_CLASS: Record<GapLevel, string> = {
  neutral: "text-text",
  warm: "text-t-warm",
  hot: "text-security-alert",
  cool: "text-t-cool",
};

export function gapClass(level: GapLevel): string {
  return GAP_TEXT_CLASS[level];
}

/** What a gap is measured against: the A/C setpoint, or the Salon's target. */
export type GapRef = "clim" | "salon";

const REF_LABEL: Record<GapRef, { suffix: string; neutral: string }> = {
  clim: { suffix: "clim", neutral: "≈ consigne" },
  salon: {
    suffix: `obj. ${SALON_TARGET_C}°`,
    neutral: `≈ obj. ${SALON_TARGET_C}°`,
  },
};

/**
 * The gap in words — "+1.6° / clim", "−1.6° / clim", "+1.4° / obj. 20°", or
 * "≈ consigne" / "≈ obj. 20°" inside the neutral band. Decimal point like the
 * rest of the app's temperatures; a true minus sign (U+2212), as in the mock.
 */
export function formatGap(gap: number, ref: GapRef): string {
  const label = REF_LABEL[ref];
  if (gapLevel(gap) === "neutral") return label.neutral;
  const g = round1(gap);
  const sign = g > 0 ? "+" : "−";
  return `${sign}${Math.abs(g).toFixed(1)}° / ${label.suffix}`;
}

/** The A/C as the room row needs it: mode, numeric setpoint, staleness. */
export interface ClimateReading {
  readonly mode: string | null;
  readonly setpoint: number | null;
  readonly isStale: boolean;
}

export type RoomReference =
  | { readonly kind: GapRef; readonly value: number }
  | {
      readonly kind: "none";
      readonly label: "clim arrêtée" | "pas de consigne";
    };

/**
 * The room's reference. RDC → the Salon's fixed target. Upstairs → the A/C
 * setpoint while it runs; A/C off → "clim arrêtée" even if a setpoint is still
 * readable (decision D3, Florian 2026-11-28); running without a numeric
 * setpoint (dry / fan_only), stale or unmapped → "pas de consigne". Never a
 * colour computed against an unknown reference.
 */
export function roomReference(
  floor: Floor,
  clim: ClimateReading | null,
): RoomReference {
  if (floor === "rdc") return { kind: "salon", value: SALON_TARGET_C };
  if (clim == null || clim.isStale)
    return { kind: "none", label: "pas de consigne" };
  if (clim.mode === "off") return { kind: "none", label: "clim arrêtée" };
  if (clim.setpoint == null) return { kind: "none", label: "pas de consigne" };
  return { kind: "clim", value: clim.setpoint };
}

export type Trend = "up" | "flat" | "down";

/** Trend thresholds over one hour (UX-DR34): ±0.3 °C and ±100 ppm. */
export const TEMP_TREND_DELTA = 0.3;
export const CO2_TREND_DELTA = 100;

/** A point of `@hakit` `useHistory().entityHistory` (times in SECONDS). */
export interface HistoryPoint {
  readonly s: string;
  readonly lu: number;
  readonly lc?: number;
}

const num = (v: string | number | null | undefined): number | null => {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

/**
 * Direction over the history window: current − the OLDEST numeric point (HA
 * sends the state at the window start first). Bounds inclusive; the delta is
 * rounded to 0.1 so float noise (21.8 − 21.5 = 0.2999…) cannot flip it.
 * `null` without a usable point or current value — the caller reserves the
 * arrow's room and shows nothing.
 */
export function trendOf(
  history: readonly HistoryPoint[],
  current: string | number | null | undefined,
  threshold: number,
): Trend | null {
  const now = num(current);
  if (now == null) return null;
  let oldest: { t: number; v: number } | null = null;
  for (const p of history) {
    const v = num(p.s);
    const t = p.lc ?? p.lu;
    if (v == null || !Number.isFinite(t)) continue;
    if (oldest == null || t < oldest.t) oldest = { t, v };
  }
  if (oldest == null) return null;
  const delta = round1(now - oldest.v);
  if (delta >= threshold) return "up";
  if (delta <= -threshold) return "down";
  return "flat";
}

/**
 * The room detail temperature chart's reference line (Story 13.2, D2): the
 * SAME reference as the home row — the A/C setpoint upstairs (climate cyan,
 * as the mock's "consigne 22°"), the Salon's fixed target (muted). No line
 * without a reference. Replaced the global 26° / 20° lines on that chart; the
 * outdoor `/meteo` curve has none since Story 13.6 (D4), so those lines and
 * their constants are gone.
 */
export function roomReferenceLines(
  reference: RoomReference,
): readonly { y: number; color: string }[] {
  if (reference.kind === "clim")
    return [{ y: reference.value, color: "var(--color-accent-climate)" }];
  if (reference.kind === "salon")
    return [{ y: reference.value, color: "var(--color-text-muted)" }];
  return [];
}
