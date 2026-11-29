import { useNavigate } from "react-router-dom";
import { SectionCard } from "../ui/SectionCard";
import { CarIcon, PlugIcon, ThermometerIcon } from "../ui/SectionIcons";
import { useTeslaControls, type ClimateControl } from "./useTeslaControls";
import { OfflinePill } from "../ui/OfflinePill";
import { Skeleton } from "../ui/Skeleton";
import { batteryColorClass, parseBattery } from "./vacuum-status";
import {
  chargeLine,
  chargingLabel,
  chargingLabelShort,
  freshnessLabel,
  formatTemp,
  isPlugged,
  roundKm,
  spokenTesla,
  teslaAlert,
} from "./tesla-format";
import { useTesla } from "./useTesla";

/**
 * TeslaCard — the home's « Tesla » card, at the top of the right column
 * (Stories 12.1 and 12.2, UX-DR38). The information zone (heading, level,
 * charge) is ONE button to `/tesla`; the cabin-climate controls sit BESIDE it
 * (a button cannot hold buttons): « Dedans N° », − / setpoint / +, and
 * « Lancer » / « Arrêter » (decision D1 of 12.2: this 48px row replaces the
 * 12.1 cabin line, the outside temperature lives on `/tesla`, the alert moved
 * to the heading). −/+ stays local while the clim is off: one tap on « Lancer »
 * sends ONE command (one wake). Waking reads « Réveil de la voiture… ».
 *
 * Top to bottom: level (30px) + whole km + charging state in words (plug icon
 * when plugged); the level bar with the charge-limit marker; « Pleine à HH:MM
 * · lim. N % » + power while charging, else « Limite N % »; then the climate
 * row. The heading carries the alert (ONLY when something is open or
 * unlocked) and the freshness (« En ligne » / « Endormie · depuis HH:MM »,
 * AD-19a). While a command waits, the climate controls are blocked: a re-tap
 * would send a second command to a car that is just waking.
 *
 * Only the battery level decides « Hors ligne » (AD-6): a field without
 * object, like the charge end when not charging, must never darken the card.
 * VoiceOver reads the whole card through its name (`spokenTesla`).
 *
 * `narrow` (Story 13.3, D1): the 292px right column of the 3-column home.
 * The climate row (362 to 397px wide) splits in two, as in mock v3: the status
 * and − / setpoint / +, then « Lancer la clim à N° » across the card.
 */
export function TeslaCard({ narrow = false }: { narrow?: boolean }) {
  const navigate = useNavigate();
  const t = useTesla();
  const level = parseBattery(t.hero.value);
  const km = roundKm(t.range);
  // Narrow (13.3): « Endormie » without its time — beside the alert, the full
  // « Endormie · depuis HH:MM » (143px) would pass the 292px card; `/tesla`
  // keeps it.
  const freshness = freshnessLabel(
    t.status,
    narrow ? undefined : t.statusSince,
  );
  const alert = teslaAlert({
    lock: t.lock,
    doors: t.doors.map((d) => d.state),
    windows: t.windows.map((w) => w.state),
    trunk: t.trunk,
    frunk: t.frunk,
  });
  const line = chargeLine({
    state: t.chargingState,
    endsAt: t.chargeEndsAt,
    limit: t.chargeLimit,
    power: t.chargerPower,
  });
  const limit = parseBattery(t.chargeLimit);
  const loading = t.hero.loading && !t.offline;
  const controls = useTeslaControls({
    asleep: t.status === "off",
    offline: t.offline,
  });
  const spoken = spokenTesla({
    level,
    km,
    state: t.chargingState,
    endsAt: t.chargeEndsAt,
    limit: t.chargeLimit,
    inside: t.insideTemp,
    alert,
    freshness,
    offline: t.offline,
  });

  return (
    <div data-testid="tesla-card" className="flex-none">
      <SectionCard
        title="Tesla ›"
        icon={<CarIcon />}
        stale={t.offline}
        wrap={(content) => (
          <button
            type="button"
            onClick={() => navigate("/tesla")}
            aria-label={spoken}
            className="block w-full text-left"
          >
            {content}
          </button>
        )}
        footer={
          loading ? null : (
            <ClimateRow
              climate={controls.climate}
              inside={t.insideTemp}
              narrow={narrow}
            />
          )
        }
        right={
          <span className="flex shrink-0 items-center gap-2 text-meta">
            {alert ? (
              <span
                data-testid="tesla-alert"
                className="font-semibold text-security-alert"
              >
                {alert.extra ? `${alert.text} +${alert.extra}` : alert.text}
              </span>
            ) : null}
            {t.offline ? (
              <OfflinePill since={t.hero.since} compact={narrow} />
            ) : freshness ? (
              <span className="text-text-muted">{freshness}</span>
            ) : null}
          </span>
        }
      >
        {loading ? (
          <Skeleton className="h-[96px] w-full" />
        ) : (
          <div
            className={`flex flex-col gap-2 ${t.offline ? "text-stale-text" : ""}`}
          >
            <div className="flex items-baseline gap-2">
              <span className="text-[30px] leading-none font-semibold tabular-nums">
                {level != null ? `${level} %` : "—"}
              </span>
              <span className="min-w-0 flex-1 truncate text-label text-text-muted tabular-nums">
                {km != null ? `${km} km` : ""}
              </span>
              <span
                className={`inline-flex shrink-0 items-center gap-1 text-label font-semibold ${chargingClass(t.chargingState)}`}
              >
                {/* Narrow (13.3): no plug beside « Sans courant » — 4px short
                    for the km otherwise; the amber words say « plugged, no
                    power » on their own. */}
                {isPlugged(t.chargingState) &&
                !(narrow && t.chargingState === "no_power") ? (
                  <PlugIcon />
                ) : null}
                {narrow
                  ? chargingLabelShort(t.chargingState)
                  : chargingLabel(t.chargingState)}
              </span>
            </div>
            <div aria-hidden className="relative h-3 rounded-full bg-white/12">
              <span
                data-testid="tesla-level"
                className={`absolute inset-y-0 left-0 rounded-full bg-current ${batteryColorClass(level)}`}
                style={{ width: `${clamp(level)}%` }}
              />
              {limit != null ? (
                <span
                  data-testid="tesla-limit"
                  className="absolute -inset-y-1 w-0.5 -translate-x-1/2 bg-white/80"
                  style={{ left: `${clamp(limit)}%` }}
                />
              ) : null}
            </div>
            <div className="flex min-h-[16px] items-center justify-between gap-2 text-meta text-text-muted tabular-nums">
              <span className="min-w-0 truncate">{line.left}</span>
              {line.right ? (
                <span className="shrink-0 font-semibold text-text">
                  {line.right}
                </span>
              ) : null}
            </div>
          </div>
        )}
      </SectionCard>
    </div>
  );
}

/**
 * The cabin-climate row (12.2, D1): « Dedans N° » — or the command's status
 * (« Réveil de la voiture… », « Voiture injoignable ») — then − setpoint + and
 * « Lancer » / « Arrêter ». Siblings of the navigation button: tapping them
 * never opens `/tesla`. 48px targets (NFR2).
 *
 * `narrow` (13.3, D1): two lines. The status may wrap on two lines beside the
 * −/+ (never truncated: « Réveil de la voiture… » must stay readable), the
 * thermometer is dropped to give it room, and the launch button spans the card.
 */
function ClimateRow({
  climate,
  inside,
  narrow,
}: {
  climate: ClimateControl;
  inside: string | null;
  narrow: boolean;
}) {
  const step =
    "inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-md border border-tile-border bg-tile-fill text-title font-semibold text-text disabled:opacity-40";
  const statusClass =
    climate.status === "Voiture injoignable"
      ? "font-semibold text-security-alert"
      : "text-text-muted";
  const statusText = climate.status ?? `Dedans ${formatTemp(inside)}`;
  const minus = (
    <button
      type="button"
      aria-label="Baisser la consigne"
      disabled={climate.disabled}
      onClick={() => climate.bump(-1)}
      className={step}
    >
      −
    </button>
  );
  const setpoint = (
    <span className="w-12 shrink-0 text-center text-title font-semibold tabular-nums text-accent-climate">
      {`${climate.setpoint}°`}
    </span>
  );
  const plus = (
    <button
      type="button"
      aria-label="Monter la consigne"
      disabled={climate.disabled}
      onClick={() => climate.bump(1)}
      className={step}
    >
      +
    </button>
  );
  const launchLabel = climate.on
    ? "Arrêter la clim"
    : `Lancer la clim à ${climate.setpoint}°`;
  if (narrow)
    return (
      <div className="mt-2 flex flex-col gap-2 border-t border-tile-border pt-2">
        <div className="flex items-center gap-2">
          <span
            role="status"
            className={`min-w-0 flex-1 text-meta leading-tight tabular-nums ${statusClass}`}
          >
            {statusText}
          </span>
          {minus}
          {setpoint}
          {plus}
        </div>
        <button
          type="button"
          disabled={climate.disabled}
          onClick={climate.on ? climate.stop : climate.launch}
          className="inline-flex h-12 w-full items-center justify-center rounded-md border border-accent-climate/50 bg-accent-climate/15 px-4 text-label font-semibold text-text disabled:opacity-40"
        >
          {launchLabel}
        </button>
      </div>
    );
  return (
    <div className="mt-2 flex items-center gap-2 border-t border-tile-border pt-2">
      <span className="shrink-0 text-text-muted">
        <ThermometerIcon />
      </span>
      <span
        role="status"
        className={`min-w-0 flex-1 truncate text-meta tabular-nums ${statusClass}`}
      >
        {statusText}
      </span>
      {minus}
      {setpoint}
      {plus}
      <button
        type="button"
        disabled={climate.disabled}
        onClick={climate.on ? climate.stop : climate.launch}
        aria-label={launchLabel}
        className="inline-flex h-12 shrink-0 items-center justify-center rounded-md border border-accent-climate/50 bg-accent-climate/15 px-4 text-label font-semibold text-text disabled:opacity-40"
      >
        {climate.on ? "Arrêter" : "Lancer"}
      </button>
    </div>
  );
}

/** Colour only reinforces the words (UX-DR14). */
function chargingClass(state: string | null): string {
  switch (state) {
    case "charging":
    case "starting":
    case "complete":
      return "text-security-ok";
    case "no_power":
      return "text-accent-lights";
    default:
      return "text-text";
  }
}

const clamp = (n: number | null) => Math.max(0, Math.min(100, n ?? 0));
