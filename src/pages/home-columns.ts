/**
 * Tailwind grid-template classes for the home's domain columns (UX-DR11,
 * direction B « par domaine », SCP 2026-11-27), keyed by how many columns are
 * present.
 *
 * - 2 → Ambiance (312px) · Maison (rest). Used while the centre column has no
 *   content yet (decision D1 of story 13.1: an empty 350px hole in the middle
 *   of the kiosk is worse than a 2-column layout).
 * - 3 → Ambiance (312px) · Scènes & automatisations (rest) · Maison (292px),
 *   once 13.3 gives the centre column its content.
 *
 * Written out as LITERALS, never interpolated: the Tailwind compiler only
 * generates classes it can see verbatim in the source, so a class built at
 * runtime (`grid-cols-[${…}]`) would silently produce no CSS and collapse the
 * layout. Same reason as the former `home-grid.ts` table.
 *
 * Lives in its own module (not `HomeByDomain.tsx`) so the page module only
 * exports components — a mixed module breaks React Fast Refresh.
 */
export const HOME_COLUMNS: Record<number, string | undefined> = {
  2: "grid-cols-[312px_minmax(0,1fr)]",
  3: "grid-cols-[312px_minmax(0,1fr)_292px]",
};
