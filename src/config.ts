/**
 * App display config (single source for tunable UI values).
 *
 * (The 26° / 20° temperature reference lines and their constants were
 * removed in Story 13.6, D4: neither chart draws them any more.)
 */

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

/**
 * Longest a camera live view stays open (Story 4.2, AC 12, decision D3): the
 * cameras run on BATTERY and the kiosk has no automatic return to the home, so
 * a live view left open would drain a camera in days. Counted from the tap;
 * the page shows the countdown. To retune after measuring the battery cost.
 */
export const CAMERA_LIVE_MAX_MS = 60_000;

/**
 * How long a live view may take to show its first frame before « Direct
 * indisponible » (Story 4.2, AC 9): a sleeping battery camera needs several
 * seconds to wake. Below this, a slow wake would read as a failure. To
 * recalibrate with Task 0.2's measured wake time.
 */
export const CAMERA_CONNECT_TIMEOUT_MS = 15_000;
