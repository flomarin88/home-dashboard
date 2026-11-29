/**
 * Words of the automation rows (Story 13.3). HA exposes no « next run » for an
 * automation, only `last_triggered`; D3 (Florian, 2026-11-29) keeps the last
 * run alone — no schedule written in the config, none computed in the app
 * (AD-4).
 */

const TIME = new Intl.DateTimeFormat("fr-FR", {
  hour: "2-digit",
  minute: "2-digit",
});
const DAY = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "short",
});

const dayStart = (d: Date) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** « Dernière : 08:05 » today, « Dernière : hier 23:41 », else « Dernière : 12 nov. ». */
export function lastRunLabel(raw: unknown, now: Date = new Date()): string {
  if (typeof raw !== "string" || raw === "") return "Jamais déclenchée";
  const at = new Date(raw);
  if (Number.isNaN(at.getTime())) return "Jamais déclenchée";
  const days = Math.round((dayStart(now) - dayStart(at)) / 86_400_000);
  if (days <= 0) return `Dernière : ${TIME.format(at)}`;
  if (days === 1) return `Dernière : hier ${TIME.format(at)}`;
  return `Dernière : ${DAY.format(at)}`;
}

/** The pill's accessible name: state in words, then what a tap does (AC 11). */
export function automationSpoken(
  label: string,
  state: "on" | "off" | null,
): string {
  if (state === "on") return `${label} : active. Suspendre`;
  if (state === "off") return `${label} : suspendue. Réactiver`;
  return `${label} : indisponible`;
}
