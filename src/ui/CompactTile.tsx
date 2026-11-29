import type { ReactNode } from "react";

/**
 * CompactTile (Story 13.3, D1) — the « Maison » tiles of the 3-column home,
 * at ~125px wide in the 292px right column (mock v3): icon + name, then the
 * state in words. The whole tile is ONE button (open the page, or toggle).
 * 56px high, like the watering tile beside it. Socket lost (AD-6): dashed
 * border, stale text, inert.
 */
export function CompactTile({
  domain,
  icon,
  title,
  status,
  stale,
  lit = false,
  onClick,
  ariaLabel,
}: {
  domain: string;
  icon: ReactNode;
  title: string;
  status: string;
  stale: boolean;
  /** A light that is on: amber accent, like the full light tile. */
  lit?: boolean;
  onClick?: () => void;
  ariaLabel: string;
}) {
  const frame = stale
    ? "border-dashed border-stale text-stale-text"
    : lit
      ? "border-accent-lights/50 bg-accent-lights/10 text-text"
      : "border-tile-border text-text";
  return (
    <button
      type="button"
      data-domain={domain}
      onClick={onClick}
      disabled={!onClick}
      aria-label={ariaLabel}
      className={`flex min-h-[56px] w-full min-w-0 flex-col justify-center gap-0.5 rounded-md border bg-tile-fill px-3 py-2 text-left ${frame}`}
    >
      <span className="flex min-w-0 items-center gap-1.5 text-label font-semibold">
        <span className="shrink-0 text-text-muted">{icon}</span>
        <span className="min-w-0">{title}</span>
      </span>
      <span
        className={`text-meta tabular-nums ${lit ? "text-accent-lights" : "text-text-muted"}`}
      >
        {status}
      </span>
    </button>
  );
}
