import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";

/**
 * PageHeader — the v3 header row shared by the pages opened from the top bar
 * (Story 13.6, AC 1): « ‹ Accueil » (back to `/`), then the page's icon and
 * title, then a right-hand slot (the source + battery on /meteo, the view
 * controls on /agenda). One 52px row: the controls' 44px targets plus their
 * 4px frame, and the row the 10.3 filters will share (UX-DR29).
 *
 * The icon is decorative and always sits beside the title text (UX-DR37).
 * Replaces the `BackLink` of /meteo and the `Breadcrumb` of /agenda (the
 * other detail pages keep their own `BackLink` for now); the back control
 * keeps their accessible name, so "Accueil" still finds it.
 */
export function PageHeader({
  title,
  icon,
  right,
}: {
  title: string;
  /** Inline SVG (`currentColor`, `aria-hidden`) shown before the title. */
  icon: ReactNode;
  right?: ReactNode;
}) {
  const navigate = useNavigate();
  return (
    <div className="flex h-[52px] flex-none items-center gap-3">
      <button
        type="button"
        onClick={() => navigate("/")}
        className="inline-flex min-h-[44px] flex-none items-center gap-1 pr-1 text-label font-semibold text-text-muted"
      >
        ‹ Accueil
      </button>
      <h1 className="flex flex-none items-center gap-2 text-page-title font-bold text-text">
        <span className="shrink-0">{icon}</span>
        {title}
      </h1>
      <span className="min-w-0 flex-1" />
      {right}
    </div>
  );
}
