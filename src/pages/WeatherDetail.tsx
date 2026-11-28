import { lazy, Suspense } from "react";
import { useHistory, useWeather } from "@hakit/core";
import type { EntityName, FilterByDomain } from "@hakit/core";
import { isConfigured } from "../hakit";
import { ErrorBoundary } from "../ui/ErrorBoundary";
import { PageHeader } from "../ui/PageHeader";
import { SectionCard } from "../ui/SectionCard";
import { ThermometerIcon } from "../ui/SectionIcons";
import { CalendarIcon } from "../widgets/AgendaIcons";
import { weatherConfig } from "../entities";
import type { WeatherConfig } from "../entities";
import { useEntityValue } from "../hakit/useEntityValue";
import { formatSensorValue } from "../widgets/room-sensor-format";
import {
  WeatherIcon,
  DropletIcon,
  SunriseIcon,
  SunsetIcon,
} from "../widgets/WeatherIcon";

// Lazy so Recharts is code-split off the home warm-start bundle (shared chunk
// with the room-detail charts; AD-9 / PWA precache stays lean).
const SensorHistoryChart = lazy(() => import("../widgets/SensorHistoryChart"));
import { BatteryPill } from "../ui/BatteryPill";
import {
  trendArrow,
  trendColorClass,
  conditionLabel,
  forecastDayLabel,
  forecastHourLabel,
  formatSunTime,
  seriesExtremes,
  weekRangeBars,
} from "../widgets/weather-format";
import { SPARKLINE_HOURS } from "../config";

type WeatherEntityId = FilterByDomain<EntityName, "weather">;

/**
 * WeatherDetail — deep page for the outdoor weather (Story 6.2, AD-10), opened by
 * tapping `TopBarWeather`. Content-only — the ground + top bar belong to
 * `KioskShell` (TD-1). Fits the 1024×748 kiosk viewport with NO scroll
 * (memory: target-device-and-layout; guarded by WeatherDetail.layout.test).
 *
 * v3 grammar since Story 13.6 (mock `mock-details-meteo-elec-agenda.html`):
 * the shared `PageHeader` (source + module battery on the right), then a
 * flexible left column — Actuel, the 24 h curve with its min / max marks —
 * and a 400px right column — the 7 days ABOVE the hourly forecast (D3,
 * Florian 2026-11-28, reversing the 2026-07-17 "hourly above daily"): the
 * min→max bars need the width and read as one week.
 *
 * The outdoor curve has NO reference line (D4, 2026-11-28): no comfort
 * reference applies outside, and the min / max marks already anchor it. Both
 * forecasts come from the HA `weather.*` entity (`useWeather`); without one
 * they fall back to an "à venir" seam.
 */
export function WeatherDetail() {
  const cfg = weatherConfig();
  if (!isConfigured || !cfg) {
    return (
      <div className="flex h-full flex-col gap-2">
        <WeatherHeader />
        <p className="text-meta text-text-muted">Météo non configurée.</p>
      </div>
    );
  }
  return <WeatherDetailContent cfg={cfg} />;
}

function WeatherHeader({ batteryEntityId }: { batteryEntityId?: string }) {
  return (
    <PageHeader
      title="Météo extérieure"
      icon={
        <WeatherIcon condition="partlycloudy" size={20} className="text-text" />
      }
      right={
        batteryEntityId ? (
          <span className="flex flex-none items-center gap-2 text-meta text-text-muted">
            Module extérieur Netatmo
            <BatteryPill entityId={batteryEntityId} />
          </span>
        ) : null
      }
    />
  );
}

export function WeatherDetailContent({ cfg }: { cfg: WeatherConfig }) {
  const temp = useEntityValue(cfg.tempEntityId as EntityName);
  const humidity = useEntityValue(cfg.humidityEntityId as EntityName);
  const trend = useEntityValue(cfg.trendEntityId as EntityName);
  const sunrise = useEntityValue(cfg.sunriseEntityId as EntityName);
  const sunset = useEntityValue(cfg.sunsetEntityId as EntityName);
  const condition = useEntityValue(
    (cfg.conditionEntityId ?? cfg.tempEntityId) as EntityName,
  );

  const { entityHistory } = useHistory(cfg.tempEntityId as EntityName, {
    hoursToShow: SPARKLINE_HOURS,
  });
  const tempSeries = entityHistory
    .map((h) => ({ t: (h.lc ?? h.lu) * 1000, value: Number(h.s) }))
    .filter((d) => Number.isFinite(d.value) && Number.isFinite(d.t));

  const arrow = trendArrow(trend.value);
  const hasCondition = Boolean(cfg.conditionEntityId);
  const forecastId = cfg.forecastEntityId as WeatherEntityId | undefined;

  return (
    <div className="flex h-full flex-col gap-grid-gap overflow-hidden">
      <WeatherHeader batteryEntityId={cfg.batteryEntityId} />

      <div
        data-testid="weather-grid"
        className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_400px] gap-grid-gap"
      >
        {/* Left column — Actuel + the 24 h curve (real Netatmo data). */}
        <div className="flex min-h-0 flex-col gap-grid-gap overflow-hidden">
          <SectionCard
            title="Actuel"
            icon={<ThermometerIcon />}
            className="flex-none"
          >
            <div className="flex items-center gap-4">
              {hasCondition ? (
                <WeatherIcon condition={condition.value} size={48} />
              ) : null}
              <div className="flex min-w-0 flex-col gap-1">
                <div className="flex items-baseline gap-2">
                  <span
                    className={`text-numeric-xl font-semibold tabular-nums ${
                      temp.isStale ? "text-stale-text" : "text-text"
                    }`}
                  >
                    {formatSensorValue(temp.value, 1)} {temp.unit ?? "°C"}
                  </span>
                  {arrow ? (
                    <span
                      className={`text-numeric-lg tabular-nums ${
                        trend.isStale
                          ? "text-stale-text"
                          : trendColorClass(trend.value)
                      }`}
                    >
                      {arrow}
                    </span>
                  ) : null}
                </div>
                {hasCondition ? (
                  <span
                    className={`text-label ${condition.isStale ? "text-stale-text" : "text-text-muted"}`}
                  >
                    {conditionLabel(condition.value)}
                  </span>
                ) : null}
              </div>
              <span className="min-w-0 flex-1" />
              <div className="grid flex-none grid-cols-[auto_auto] items-center gap-x-4 gap-y-1 text-meta tabular-nums">
                <span className="inline-flex items-center gap-1 text-text-muted">
                  <DropletIcon size={14} />
                  Humidité
                </span>
                <span
                  className={`font-semibold ${humidity.isStale ? "text-stale-text" : "text-text"}`}
                >
                  {formatSensorValue(humidity.value, 0)} %
                </span>
                <span className="inline-flex items-center gap-1 text-text-muted">
                  <SunriseIcon size={14} />
                  Lever
                </span>
                <span className="font-semibold text-text">
                  {formatSunTime(sunrise.value)}
                </span>
                <span className="inline-flex items-center gap-1 text-text-muted">
                  <SunsetIcon size={14} />
                  Coucher
                </span>
                <span className="font-semibold text-text">
                  {formatSunTime(sunset.value)}
                </span>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            title="Température · 24 h"
            icon={<ThermometerIcon />}
            right={
              <span className="flex-none text-caption text-text-muted">
                Toucher la courbe pour lire une heure
              </span>
            }
            className="flex min-h-0 flex-1 flex-col overflow-hidden"
          >
            <div data-testid="weather-chart" className="min-h-0 flex-1">
              <Suspense
                fallback={
                  <span className="text-meta text-text-muted">Chargement…</span>
                }
              >
                <SensorHistoryChart
                  series={tempSeries}
                  color="var(--color-accent-climate)"
                  ariaLabel="Historique de la température sur 24 heures"
                  tickSuffix="°"
                  unit="°C"
                  decimals={1}
                  tickStep={1}
                  extremes={seriesExtremes(tempSeries)}
                />
              </Suspense>
            </div>
          </SectionCard>
        </div>

        {/* Right column — the 7 days (top) + hourly (bottom) from the HA
            weather entity (D3, Florian 2026-11-28: days above hours). */}
        <div className="flex min-h-0 flex-col gap-grid-gap overflow-hidden">
          <SectionCard
            title="Prévisions 7 jours"
            icon={<CalendarIcon size={14} />}
            className="flex flex-none flex-col"
          >
            {forecastId ? (
              <ErrorBoundary fallback={<ForecastUnavailable />}>
                <DailyForecast weatherId={forecastId} />
              </ErrorBoundary>
            ) : (
              <ComingSoon note="Ajouter une intégration météo à Home Assistant (ex. Météo-France)." />
            )}
          </SectionCard>

          <SectionCard
            title="Prévisions horaires"
            className="flex min-h-0 flex-1 flex-col overflow-hidden"
          >
            {forecastId ? (
              <ErrorBoundary fallback={<ForecastUnavailable />}>
                <HourlyForecast weatherId={forecastId} />
              </ErrorBoundary>
            ) : (
              <ComingSoon note="Nécessite une intégration météo HA (prévisions horaires)." />
            )}
          </SectionCard>
        </div>
      </div>
    </div>
  );
}

const sameLocalDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

/** "Auj." for today, else the short weekday ("ven."). */
function dayLabel(iso: string): string {
  const d = new Date(iso);
  if (!Number.isNaN(d.getTime()) && sameLocalDay(d, new Date())) return "Auj.";
  return forecastDayLabel(iso);
}

const roundTemp = (n: number | null | undefined) =>
  n != null && Number.isFinite(n) ? `${Math.round(n)}°` : null;

/**
 * 7-day forecast from `weather.*` (daily), one row per day: day, icon, min,
 * the min→max bar on the WEEK's common scale (`weekRangeBars`, Story 13.6),
 * max, rain chance. The gradient only helps the eye: both values stay written
 * (UX-DR14). A day without a readable pair shows what it has, without a bar.
 */
function DailyForecast({ weatherId }: { weatherId: WeatherEntityId }) {
  const weather = useWeather(weatherId, { type: "daily" });
  const days = (weather.forecast?.forecast ?? []).slice(0, 7);
  if (days.length === 0) {
    return (
      <span className="text-meta text-text-muted">
        Prévisions indisponibles
      </span>
    );
  }
  const { bars } = weekRangeBars(days);
  return (
    <ul data-testid="daily-forecast" className="flex flex-col">
      {days.map((f, i) => {
        const bar = bars[i];
        return (
          <li
            key={f.datetime}
            className="grid h-[30px] grid-cols-[44px_22px_minmax(0,1fr)_76px] items-center gap-2 border-b border-white/[0.06] text-meta last:border-b-0"
          >
            <span className="font-semibold capitalize text-text">
              {dayLabel(f.datetime)}
            </span>
            <WeatherIcon condition={f.condition} size={18} />
            <span className="flex min-w-0 items-center gap-1.5 tabular-nums">
              <span className="w-[28px] flex-none text-right text-text-muted">
                {roundTemp(f.templow) ?? ""}
              </span>
              <span className="relative h-1.5 min-w-0 flex-1 rounded-full bg-white/[0.08]">
                {bar ? (
                  <span
                    data-testid="range-bar"
                    className="absolute inset-y-0 min-w-1.5 rounded-full bg-linear-to-r from-t-cool to-t-warm"
                    style={{ left: `${bar.left}%`, width: `${bar.width}%` }}
                  />
                ) : null}
              </span>
              <span className="w-[28px] flex-none text-text">
                {roundTemp(f.temperature) ?? "—"}
              </span>
            </span>
            <span className="whitespace-nowrap text-right tabular-nums text-text-muted">
              {f.precipitation_probability != null
                ? `pluie ${Math.round(f.precipitation_probability)} %`
                : ""}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Next-hours forecast row from `weather.*` (hourly) — replaces "pluie dans 1h". */
function HourlyForecast({ weatherId }: { weatherId: WeatherEntityId }) {
  const weather = useWeather(weatherId, { type: "hourly" });
  const hours = (weather.forecast?.forecast ?? []).slice(0, 8);
  if (hours.length === 0) {
    return (
      <span className="text-meta text-text-muted">
        Prévisions indisponibles
      </span>
    );
  }
  return (
    <div className="flex min-h-0 flex-1 items-stretch gap-1 overflow-hidden">
      {hours.map((f) => (
        <div
          key={f.datetime}
          className="flex flex-1 flex-col items-center justify-center gap-1"
        >
          <span className="text-meta text-text-muted">
            {forecastHourLabel(f.datetime)}
          </span>
          <WeatherIcon condition={f.condition} size={20} />
          <span className="text-meta tabular-nums text-text">
            {Number.isFinite(f.temperature)
              ? `${Math.round(f.temperature)}°`
              : "—"}
          </span>
          {f.precipitation_probability != null ? (
            <span className="text-meta tabular-nums text-accent-shutters">
              {Math.round(f.precipitation_probability)}%
            </span>
          ) : null}
        </div>
      ))}
    </div>
  );
}

/**
 * Fallback rendered by the forecast ErrorBoundary when `useWeather` throws (e.g.
 * the entity doesn't support the requested forecast type, or a transient HA
 * subscription error). Degrades the tile instead of blanking the page (AD-6).
 */
function ForecastUnavailable() {
  return (
    <span className="text-meta text-text-muted">Prévisions indisponibles</span>
  );
}

/** Placeholder for a seam awaiting the HA weather integration (Task 0). */
function ComingSoon({ note }: { note: string }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-label font-semibold text-text">À venir</span>
      <span className="text-meta text-text-muted">{note}</span>
    </div>
  );
}
