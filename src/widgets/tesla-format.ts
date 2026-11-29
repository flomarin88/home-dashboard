import { formatSince } from "../hakit/stale";
import { formatSensorValue } from "./room-sensor-format";

/**
 * Tesla words and numbers (Story 12.1, AC 4-10) — pure, so the card and the
 * page only render strings. Every state becomes a French word: never the raw
 * HA enum (Krug), never a colour alone (UX-DR14).
 */

type State = string | null | undefined;

const UNKNOWN = new Set(["unavailable", "unknown", ""]);
/** A state HA actually knows (not missing, `unavailable` or `unknown`). */
const known = (s: State): s is string => s != null && !UNKNOWN.has(s);

const CHARGING: Record<string, string> = {
  charging: "En charge",
  starting: "Démarrage de la charge",
  stopped: "Branchée · en pause",
  complete: "Charge terminée",
  no_power: "Branchée · pas de courant",
  disconnected: "Débranchée",
};

export function chargingLabel(state: State): string {
  return (state != null && CHARGING[state]) || "—";
}

/**
 * The 292px card of the 3-column home (Story 13.3, D1): the three labels too
 * wide to sit beside « 100 % » and the km (WebKit: « Branchée · pas de
 * courant » 176px, « Démarrage de la charge » 161px, « Charge terminée »
 * 113px, for ~106px left). The plug icon still says « plugged ». VoiceOver and
 * `/tesla` keep the full words.
 */
const CHARGING_SHORT: Record<string, string> = {
  starting: "Démarrage",
  complete: "Chargée",
  no_power: "Sans courant",
};

export function chargingLabelShort(state: State): string {
  return (state != null && CHARGING_SHORT[state]) || chargingLabel(state);
}

/** Plugged in (cable in the car) — shows the plug icon next to the words. */
export function isPlugged(state: State): boolean {
  return state != null && state in CHARGING && state !== "disconnected";
}

/** A valid charge-end timestamp as "HH:MM", or null (card and page share it). */
export function endTime(endsAt: State): string | null {
  if (!known(endsAt)) return null;
  const t = new Date(endsAt).getTime();
  return Number.isFinite(t) ? formatSince(t) : null;
}

const num = (s: State): number | null => {
  if (!known(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

/**
 * The card's charge line: « Pleine à HH:MM · lim. N % » + the power while
 * charging with a known end; else « Limite N % » and nothing on the right
 * (AC 4: the power belongs to the « pleine à » line).
 */
export function chargeLine({
  state,
  endsAt,
  limit,
  power,
}: {
  state: State;
  endsAt: State;
  limit: State;
  power: State;
}): { left: string | null; right: string | null } {
  const lim = num(limit);
  const end = state === "charging" ? endTime(endsAt) : null;
  const left =
    end != null
      ? `Pleine à ${end}${lim != null ? ` · lim. ${Math.round(lim)} %` : ""}`
      : lim != null
        ? `Limite ${Math.round(lim)} %`
        : null;
  const p = end != null ? num(power) : null;
  return { left, right: p != null ? `${formatSensorValue(p, 1)} kW` : null };
}

export function roundKm(raw: State): number | null {
  const n = num(raw);
  return n == null ? null : Math.round(n);
}

/** Same convention as the rest of the app (`formatSensorValue`, 1 decimal). */
export function formatTemp(raw: State): string {
  const v = formatSensorValue(raw, 1);
  return v === "—" ? v : `${v}°`;
}

export function cabinLine(inside: State, outside: State): string {
  return `Habitacle ${formatTemp(inside)} · ext. ${formatTemp(outside)}`;
}

export interface TeslaAlert {
  /** The first anomaly, in order: lock, door, window, trunk. */
  readonly text: string;
  /** How many OTHER anomalies there are (shown as « +N »). */
  readonly extra: number;
}

/**
 * The card's alert, ONLY when something is abnormal (Nielsen 8). A sensor HA
 * does not know (`unavailable`, `unknown`, missing) never raises one: crying
 * wolf every time the car sleeps would teach everyone to ignore it.
 */
export function teslaAlert({
  lock,
  doors,
  windows,
  trunk,
  frunk,
}: {
  lock: State;
  doors: readonly State[];
  windows: readonly State[];
  trunk: State;
  frunk: State;
}): TeslaAlert | null {
  const open = (s: State) => known(s) && s !== "closed";
  const anomalies = [
    known(lock) && lock !== "locked" ? "Non verrouillée" : null,
    doors.some((s) => s === "on") ? "Portière ouverte" : null,
    windows.some((s) => s === "on") ? "Vitre ouverte" : null,
    open(trunk) || open(frunk) ? "Coffre ouvert" : null,
  ].filter((a): a is string => a != null);
  return anomalies.length
    ? { text: anomalies[0], extra: anomalies.length - 1 }
    : null;
}

/**
 * Freshness (AD-19a): « En ligne », or « Endormie · depuis HH:MM » — the time
 * the car fell asleep (the `last_changed` of its status sensor), which is
 * about when its values were last read. Null when the status is unknown.
 */
export function freshnessLabel(
  status: State,
  lastChanged: string | undefined,
): string | null {
  if (status === "on") return "En ligne";
  if (status === "off") {
    const t = formatSince(lastChanged);
    return t ? `Endormie · depuis ${t}` : "Endormie";
  }
  return null;
}

const SEAT: Record<string, string> = {
  off: "Arrêt",
  low: "Doux",
  medium: "Moyen",
  high: "Fort",
};

export function seatHeatLabel(state: State): string {
  return (state != null && SEAT[state]) || "—";
}

/** Doors / windows: « Toutes fermées », the open ones, or « — » if unknown. */
export function openListLabel(
  entries: readonly { label: string; state: State }[],
): string {
  const open = entries.filter((e) => e.state === "on").map((e) => e.label);
  if (open.length) return open.join(", ");
  return entries.some((e) => known(e.state)) ? "Toutes fermées" : "—";
}

/** The tracker's STATE in words — its lat/long attributes are never read. */
export function locationLabel(state: State): string | null {
  if (!known(state)) return null;
  return state === "home" ? "À la maison" : "Hors de la maison";
}

export function climateLabel(state: State, target: unknown): string {
  if (!known(state)) return "—";
  if (state === "off") return "Arrêtée";
  return typeof target === "number" && Number.isFinite(target)
    ? `En marche · ${target}°` // as the control shows it (21.5°, review P2-4)
    : "En marche";
}

export function lockLabel(state: State): string {
  if (state === "locked") return "Verrouillée";
  return known(state) ? "Non verrouillée" : "—";
}

export function coverLabel(state: State): string {
  if (state === "closed") return "Fermé";
  return known(state) ? "Ouvert" : "—";
}

/** On / off sensors in words (cable, defrost, sentry). */
export function onOffLabel(state: State, on: string, off: string): string {
  if (state === "on") return on;
  if (state === "off") return off;
  return "—";
}

/**
 * What VoiceOver reads for the home card (AC 8): the whole card, in its
 * order, missing parts omitted; « Hors ligne » replaces the freshness when the
 * source is lost.
 */
export function spokenTesla({
  level,
  km,
  state,
  endsAt,
  limit,
  inside,
  alert,
  freshness,
  offline,
}: {
  level: number | null;
  km: number | null;
  state: State;
  endsAt: State;
  limit: State;
  inside: State;
  alert: TeslaAlert | null;
  freshness: string | null;
  offline: boolean;
}): string {
  const lim = num(limit);
  const end = state === "charging" ? endTime(endsAt) : null;
  const charging = chargingLabel(state);
  const core = [
    level != null ? `${level} %` : null,
    km != null ? `${km} km` : null,
    charging !== "—" ? charging : null,
    end != null ? `pleine à ${end}` : null,
    lim != null ? `limite ${Math.round(lim)} %` : null,
  ].filter(Boolean);
  const temp = formatTemp(inside);
  const segments = [
    core.join(", "),
    temp !== "—" ? `habitacle ${temp}` : null,
    alert
      ? alert.extra
        ? `${alert.text} et ${alert.extra} autre${alert.extra > 1 ? "s" : ""} alerte${alert.extra > 1 ? "s" : ""}`
        : alert.text
      : null,
    offline ? "Hors ligne" : freshness,
  ].filter((s): s is string => !!s);
  return `Tesla — ${segments.join(" ; ")} — ouvrir la page Tesla`;
}

/**
 * A command's state in words (Story 12.2, AD-19b): a command to a sleeping car
 * wakes it first (10-30 s), which is NOT a failure; only the vehicle timeout
 * is (« Voiture injoignable », Nielsen 9). Null when nothing is in flight.
 */
export function commandStatus({
  pending,
  failed,
  asleep,
}: {
  pending: boolean;
  failed: boolean;
  asleep: boolean;
}): string | null {
  if (pending) return asleep ? "Réveil de la voiture…" : "Envoi…";
  return failed ? "Voiture injoignable" : null;
}

/**
 * Which charge gesture `/tesla` offers (Story 12.3, D3): « Arrêter » while
 * charging, « Lancer » while plugged and paused, nothing otherwise — a
 * button that would do nothing is worse than none. Unplugged, the sentence
 * says why (Nielsen 9). `complete` and `no_power` already read on the card.
 */
export function chargeAction({
  state,
  cable,
}: {
  state: State;
  cable: State;
}): { action: "start" | "stop" | null; reason: string | null } {
  if (cable === "off" || state === "disconnected")
    return { action: null, reason: "Branchez la voiture pour charger" };
  if (state === "charging" || state === "starting")
    return { action: "stop", reason: null };
  if (state === "stopped") return { action: "start", reason: null };
  return { action: null, reason: null };
}

/**
 * The lock gesture (Story 12.4, FR-T5): « Verrouiller » only when the car is
 * unlocked (or a door is open at the latch); never anything that unlocks.
 * `locking` and `jammed` read in words, without a gesture.
 */
export function lockGesture(state: State): {
  canLock: boolean;
  note: string | null;
} {
  if (state === "unlocked" || state === "open")
    return { canLock: true, note: null };
  if (state === "locking") return { canLock: false, note: "Verrouillage…" };
  if (state === "jammed") return { canLock: false, note: "Verrou bloqué" };
  return { canLock: false, note: null };
}
