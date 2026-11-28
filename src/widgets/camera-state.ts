import { formatSince } from "../hakit/stale";
import type { HistoryPoint } from "./room-trend";

/**
 * One camera row of the « Extérieur » card (Story 4.2, AC 3-4, decision D1):
 * pure rules, so the card's JSX only renders a state and its words.
 *
 * Read from HA sensors only (camera state, person detector, battery): none of
 * them wakes a battery camera. The image lives on `/cameras`, behind a tap.
 */

/** The slice of `useEntityValue` the rules need. */
export interface EntityRead {
  readonly value: string | null;
  readonly isStale: boolean;
  readonly loading: boolean;
}

export type CameraRowState =
  | { readonly kind: "loading" }
  /** Socket lost: name + last battery, no passage state (it could be wrong). */
  | { readonly kind: "stale" }
  /** Camera `unavailable`/`unknown` while the socket is open. */
  | { readonly kind: "unavailable" }
  /** Person sensor missing or unavailable: battery only, never "Calme". */
  | { readonly kind: "noPerson" }
  | { readonly kind: "detected" }
  /** `since`: start of today's last passage, or null if none today. */
  | { readonly kind: "calm"; readonly since: Date | null };

/**
 * Start of the LAST passage since local midnight: the last `off → on`
 * transition (a first point already `on` counts as a start). A repeated `on`
 * (attribute update) is not a new passage.
 *
 * Why the history and not the sensor's `last_changed`: `last_changed` marks the
 * END of a passage (back to `off`) and is reset to HA's start time on every
 * restart — « Calme · 04:02 » would lie after each HA update (piège 12).
 */
export function lastPassageToday(
  history: readonly HistoryPoint[],
  now: Date,
): Date | null {
  const midnight = new Date(now);
  midnight.setHours(0, 0, 0, 0);
  const points = history
    .map((p) => ({ s: p.s, t: (p.lc ?? p.lu) * 1000 }))
    .filter((p) => Number.isFinite(p.t))
    .sort((a, b) => a.t - b.t);
  let start: number | null = null;
  let prev: string | null = null;
  for (const p of points) {
    // A brief `unavailable` (hub reconnect) inside a detection is not the end
    // of the passage: only `on` / `off` move the transition state.
    if (p.s !== "on" && p.s !== "off") continue;
    if (p.s === "on" && prev !== "on" && p.t >= midnight.getTime()) {
      start = p.t;
    }
    prev = p.s;
  }
  return start == null ? null : new Date(start);
}

export function cameraRowState({
  connected,
  camera,
  person,
  history,
  now,
}: {
  connected: boolean;
  camera: EntityRead;
  person: EntityRead;
  history: readonly HistoryPoint[];
  now: Date;
}): CameraRowState {
  if (!connected)
    return camera.loading ? { kind: "loading" } : { kind: "stale" };
  if (camera.isStale) return { kind: "unavailable" };
  if (person.isStale) return { kind: "noPerson" };
  if (person.value === "on") return { kind: "detected" };
  return { kind: "calm", since: lastPassageToday(history, now) };
}

/** The state in words (UX-DR14, UX-DR30); null when the row shows none. */
export function cameraStateLabel(state: CameraRowState): string | null {
  switch (state.kind) {
    case "detected":
      return "Personne détectée";
    case "calm":
      return state.since
        ? `Calme · ${formatSince(state.since.getTime())}`
        : "Calme";
    case "unavailable":
      return "Indisponible";
    default:
      return null;
  }
}
