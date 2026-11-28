/**
 * App display config (single source for tunable UI values).
 *
 * "Hot" temperature reference (red line on the /meteo temperature chart).
 * One global value for all rooms — change it here.
 */
export const TEMPERATURE_THRESHOLD_C = 26;

/** "Cold" temperature reference (blue line on the /meteo chart). */
export const TEMPERATURE_COLD_C = 20;

/**
 * Reference lines drawn on the /meteo (outdoor) TEMPERATURE history chart: 26°
 * hot (red) and 20° cold (blue). Only shown when within the visible range
 * (`ifOverflow="hidden"`). The room detail chart no longer uses them: it draws
 * the room's own reference (`roomReferenceLines`, Story 13.2).
 */
export const TEMP_REFERENCE_LINES: readonly { y: number; color: string }[] = [
  { y: TEMPERATURE_THRESHOLD_C, color: "var(--color-security-alert)" },
  { y: TEMPERATURE_COLD_C, color: "var(--color-accent-shutters)" },
];

/** CO₂ air-quality thresholds (ppm): warn ≥ 1000, alert ≥ 2000. */
export const CO2_WARN_PPM = 1000;
export const CO2_ALERT_PPM = 2000;

/**
 * Reference lines on the detail-page CO₂ history charts: 1000 ppm (orange) and
 * 2000 ppm (red). Only shown when within the visible range.
 */
export const CO2_REFERENCE_LINES: readonly { y: number; color: string }[] = [
  { y: CO2_WARN_PPM, color: "var(--color-accent-lights)" },
  { y: CO2_ALERT_PPM, color: "var(--color-security-alert)" },
];

/** Hours of history shown in the Ambiance temperature sparklines. */
export const SPARKLINE_HOURS = 24;

/**
 * The Salon's fixed comfort target (°C) — its temperature reference on the home
 * room row and the room detail chart, since the RDC has no A/C setpoint to
 * compare to (UX-DR34, Story 13.2). Upstairs rooms compare to the A/C setpoint.
 */
export const SALON_TARGET_C = 20;
