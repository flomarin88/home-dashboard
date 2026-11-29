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

/**
 * How long a Tesla command may take before « Voiture injoignable » (Story
 * 12.2, AD-19b). A command to a SLEEPING car wakes it first — 10 to 30 s
 * before HA echoes, against < 1 s for the house — and that wait is not a
 * failure: the surface says « Réveil de la voiture… » meanwhile.
 *
 * ⚠️ PROVISIONAL (decision D2, 2026-11-28): 60 s = twice the announced worst
 * wake time. To replace with Task 0.2's measure (worst of 3 real wakes × 2).
 * Never reuse another domain's timeout (5 s lights, 120 s house A/C).
 */
export const TESLA_COMMAND_TIMEOUT_MS = 60_000;

/**
 * Charge-limit tiers on `/tesla` (Story 12.3, decision D1 of Florian,
 * 2026-11-29): 80 % for every day, 100 % before a long trip. Any other limit
 * set in the Tesla app still reads, with no tier highlighted.
 */
export const TESLA_CHARGE_LIMIT_STEPS: readonly number[] = [80, 100];

/**
 * Charge current bounds (Story 12.3, Florian's addition): 8 A minimum, 16 A
 * maximum — the parking charger delivers 16 A at most. Also bounded by the
 * entity's own min / max.
 */
export const TESLA_CURRENT_MIN_A = 8;
export const TESLA_CURRENT_MAX_A = 16;

/**
 * −/+ on the charge current stay local; ONE command leaves this long after
 * the last tap (Story 12.3), so three taps do not wake the car three times.
 */
export const TESLA_CURRENT_COMMIT_MS = 1500;
