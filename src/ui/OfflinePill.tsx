import { OfflineIcon } from "./OfflineIcon";
import { formatSince } from "../hakit/stale";

/**
 * "Hors ligne" pill — the PRIMARY obsolescence cue (UX-DR10 / AD-6): icon +
 * label, plus "dernière donnée HH:MM" when a timestamp is known. State carried
 * by text + icon, never colour alone. `since` is the raw last_changed (ISO).
 *
 * `compact` (Story 13.1, home `RoomRow`): a borderless stamp, icon + "HH:MM"
 * only, so it fits beside the attenuated values on one line (the row's dashed
 * border is the frame cue). The full sentence stays in the
 * accessible text (sr-only). Without a timestamp the visible label is "—",
 * not "Hors ligne": the stamp keeps its ~40px width so the values beside it
 * still fit (code review 13.1, decision D1); the dashed row frame and the
 * icon carry the state, the full sentence stays for screen readers.
 */
export function OfflinePill({
  since,
  compact = false,
}: {
  since?: string;
  compact?: boolean;
}) {
  const time = formatSince(since);
  const full = `Hors ligne${time ? ` · dernière donnée ${time}` : ""}`;
  if (compact) {
    return (
      <span className="inline-flex w-fit shrink-0 items-center gap-1 text-caption tabular-nums text-stale-text">
        <OfflineIcon />
        <span className="sr-only">{full}</span>
        <span aria-hidden>{time || "—"}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex w-fit items-center gap-1 rounded-full border border-stale px-2 py-0.5 text-caption text-stale-text">
      <OfflineIcon />
      {full}
    </span>
  );
}
