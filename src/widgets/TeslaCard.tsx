import { useNavigate } from "react-router-dom";
import { SectionCard } from "../ui/SectionCard";
import { CarIcon, PlugIcon, ThermometerIcon } from "../ui/SectionIcons";
import { OfflinePill } from "../ui/OfflinePill";
import { Skeleton } from "../ui/Skeleton";
import { batteryColorClass, parseBattery } from "./vacuum-status";
import {
  cabinLine,
  chargeLine,
  chargingLabel,
  freshnessLabel,
  isPlugged,
  roundKm,
  spokenTesla,
  teslaAlert,
} from "./tesla-format";
import { useTesla } from "./useTesla";

/**
 * TeslaCard — the home's « Tesla » card, at the top of the right column
 * (Story 12.1, UX-DR38). READ-ONLY: the −/+ and « Lancer la clim à N° » of the
 * mock arrive with 12.2; nothing here looks touchable except the card itself,
 * ONE button to `/tesla`.
 *
 * Top to bottom: level (30px) + whole km + charging state in words (plug icon
 * when plugged); the level bar with the charge-limit marker; « Pleine à HH:MM
 * · lim. N % » + power while charging, else « Limite N % »; the cabin line,
 * with the alert on its right ONLY when something is open or unlocked — the
 * card's height never moves with the alert. Freshness (« En ligne » /
 * « Endormie · depuis HH:MM », AD-19a) sits in the heading.
 *
 * Only the battery level decides « Hors ligne » (AD-6): a field without
 * object, like the charge end when not charging, must never darken the card.
 * VoiceOver reads the whole card through its name (`spokenTesla`).
 */
export function TeslaCard() {
  const navigate = useNavigate();
  const t = useTesla();
  const level = parseBattery(t.hero.value);
  const km = roundKm(t.range);
  const freshness = freshnessLabel(t.status, t.statusSince);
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

  return (
    <button
      type="button"
      data-testid="tesla-card"
      onClick={() => navigate("/tesla")}
      aria-label={spokenTesla({
        level,
        km,
        state: t.chargingState,
        endsAt: t.chargeEndsAt,
        limit: t.chargeLimit,
        inside: t.insideTemp,
        alert,
        freshness,
        offline: t.offline,
      })}
      className="block w-full flex-none text-left"
    >
      <SectionCard
        title="Tesla ›"
        icon={<CarIcon />}
        stale={t.offline}
        right={
          t.offline ? (
            <OfflinePill since={t.hero.since} />
          ) : freshness ? (
            <span className="shrink-0 text-meta text-text-muted">
              {freshness}
            </span>
          ) : undefined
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
                {isPlugged(t.chargingState) ? <PlugIcon /> : null}
                {chargingLabel(t.chargingState)}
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
            <div className="h-px bg-tile-border" />
            <div className="flex min-h-[20px] items-center gap-2 text-meta">
              <span className="shrink-0 text-text-muted">
                <ThermometerIcon />
              </span>
              <span className="min-w-0 flex-1 truncate text-text-muted tabular-nums">
                {cabinLine(t.insideTemp, t.outsideTemp)}
              </span>
              {alert ? (
                <span
                  data-testid="tesla-alert"
                  className="shrink-0 font-semibold text-security-alert"
                >
                  {alert.extra ? `${alert.text} +${alert.extra}` : alert.text}
                </span>
              ) : null}
            </div>
          </div>
        )}
      </SectionCard>
    </button>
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
