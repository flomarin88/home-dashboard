/**
 * The lights count in words (Story 13.4, D4): « Tout est éteint »,
 * « 1 allumée », « 3 allumées ». A count is never a bare number on the kiosk.
 */
export function litLabel(count: number): string {
  if (count <= 0) return "Tout est éteint";
  return count === 1 ? "1 allumée" : `${count} allumées`;
}
