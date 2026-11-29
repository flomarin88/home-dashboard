import type { ReactNode } from "react";
import { isConfigured } from "../hakit";
import { PageHeader } from "../ui/PageHeader";
import { SectionCard } from "../ui/SectionCard";
import { CarIcon, PlugIcon, ThermometerIcon } from "../ui/SectionIcons";
import { OfflinePill } from "../ui/OfflinePill";
import { formatSensorValue } from "../widgets/room-sensor-format";
import { formatKwh } from "../widgets/consumption-format";
import { batteryColorClass, parseBattery } from "../widgets/vacuum-status";
import {
  chargingLabel,
  climateLabel,
  coverLabel,
  endTime,
  formatTemp,
  freshnessLabel,
  locationLabel,
  lockLabel,
  onOffLabel,
  openListLabel,
  roundKm,
  seatHeatLabel,
} from "../widgets/tesla-format";
import { useTesla } from "../widgets/useTesla";
import {
  useTeslaControls,
  type SelectControl,
} from "../widgets/useTeslaControls";

/**
 * /tesla (Stories 12.1, 12.2, UX-DR33) — three cards. Recharge and État are
 * READ-ONLY text (nothing looks like a switch, Nielsen 4; the charge
 * controls arrive with 12.3). Habitacle is COMMANDABLE since 12.2: setpoint
 * −/+ with « Lancer la clim à N° » / « Arrêter la clim », defrost, seats and
 * wheel in words — all visible (Nielsen 6), each command saying « Réveil de
 * la voiture… » / « Voiture injoignable » (AD-19b), rules shared with the
 * home card through `useTeslaControls`. A
 * field without object or unknown reads « — »; only the battery level (the
 * hero) turns the page « Hors ligne » (AD-6). The location is the tracker's
 * state in words, never its coordinates.
 */
export function TeslaDetail() {
  if (!isConfigured) {
    return (
      <div className="flex h-full flex-col gap-2">
        <TeslaHeader />
        <p className="text-meta text-text-muted">Tesla non configurée.</p>
      </div>
    );
  }
  return <TeslaDetailContent />;
}

function TeslaHeader({ right }: { right?: ReactNode }) {
  return (
    <PageHeader title="Tesla" icon={<CarIcon size={20} />} right={right} />
  );
}

export function TeslaDetailContent() {
  const t = useTesla();
  const c = useTeslaControls({
    asleep: t.status === "off",
    offline: t.offline,
  });
  const level = parseBattery(t.hero.value);
  const km = roundKm(t.range);
  const limit = parseBattery(t.chargeLimit);
  const freshness = freshnessLabel(t.status, t.statusSince);
  const where = locationLabel(t.location);
  const endsAt =
    (t.chargingState === "charging" ? endTime(t.chargeEndsAt) : null) ?? "—";
  const power = parseFloat(t.chargerPower ?? "");
  const rate = parseFloat(t.chargeRate ?? "");

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-grid-gap">
      <TeslaHeader
        right={
          <span className="flex shrink-0 items-center gap-2 text-meta text-text-muted">
            {t.offline ? <OfflinePill since={t.hero.since} /> : null}
            {/* Offline, the location stays: the pill replaces only the
                freshness (review P2-6). */}
            {[t.offline ? null : freshness, where?.toLowerCase()]
              .filter(Boolean)
              .join(" · ")}
          </span>
        }
      />
      <div
        className={`grid min-h-0 flex-1 grid-cols-3 items-start gap-grid-gap ${t.offline ? "text-stale-text" : ""}`}
      >
        <SectionCard
          title="Recharge"
          icon={<PlugIcon />}
          stale={t.offline}
          right={
            <span className="shrink-0 text-label font-semibold">
              {chargingLabel(t.chargingState)}
            </span>
          }
        >
          <div className="flex flex-col gap-2">
            <div className="flex items-baseline gap-2">
              <span className="text-[40px] leading-none font-semibold tabular-nums">
                {level != null ? `${level} %` : "—"}
              </span>
              <span className="text-label text-text-muted tabular-nums">
                {km != null ? `${km} km` : ""}
              </span>
            </div>
            <div
              aria-hidden
              className="relative h-3.5 rounded-full bg-white/12"
            >
              <span
                className={`absolute inset-y-0 left-0 rounded-full bg-current ${batteryColorClass(level)}`}
                style={{ width: `${clamp(level)}%` }}
              />
              {limit != null ? (
                <span
                  className="absolute -inset-y-1 w-0.5 -translate-x-1/2 bg-white/80"
                  style={{ left: `${clamp(limit)}%` }}
                />
              ) : null}
            </div>
            <Row label="Limite">{limit != null ? `${limit} %` : "—"}</Row>
            <Row label="Pleine à">{endsAt}</Row>
            <Row label="Puissance">
              {t.chargingState === "charging" && Number.isFinite(power)
                ? `${formatSensorValue(power, 1)} kW${Number.isFinite(rate) ? ` · +${Math.round(rate)} km/h` : ""}`
                : "—"}
            </Row>
            <Row label="Dernière charge">{formatKwh(t.energyAdded)}</Row>
            <Row label="Câble">
              {onOffLabel(t.cable, "Branché", "Débranché")}
            </Row>
          </div>
        </SectionCard>

        <SectionCard
          title="Habitacle"
          icon={<ThermometerIcon />}
          stale={t.offline}
        >
          <div className="flex flex-col gap-2.5">
            <Row label="Dedans · dehors">
              {`${formatTemp(t.insideTemp)} · ${formatTemp(t.outsideTemp)}`}
            </Row>
            <CommandLabel
              label="Climatisation"
              state={climateLabel(
                c.climate.on ? "on" : t.climate,
                c.climate.setpoint,
              )}
              status={c.climate.status}
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Baisser la consigne"
                disabled={c.climate.disabled}
                onClick={() => c.climate.bump(-1)}
                className={STEP}
              >
                −
              </button>
              <span className="w-12 shrink-0 text-center text-title font-semibold tabular-nums text-accent-climate">
                {`${c.climate.setpoint}°`}
              </span>
              <button
                type="button"
                aria-label="Monter la consigne"
                disabled={c.climate.disabled}
                onClick={() => c.climate.bump(1)}
                className={STEP}
              >
                +
              </button>
              <button
                type="button"
                disabled={c.climate.disabled}
                onClick={c.climate.on ? c.climate.stop : c.climate.launch}
                className="inline-flex h-12 min-w-0 flex-1 items-center justify-center rounded-md border border-accent-climate/50 bg-accent-climate/15 px-2 text-label font-semibold text-text disabled:opacity-40"
              >
                {c.climate.on
                  ? "Arrêter la clim"
                  : `Lancer la clim à ${c.climate.setpoint}°`}
              </button>
            </div>
            <button
              type="button"
              aria-pressed={c.defrost.on}
              disabled={c.defrost.disabled}
              onClick={c.defrost.toggle}
              className={`inline-flex h-12 items-center justify-between gap-2 rounded-md px-3 text-label disabled:opacity-40 ${c.defrost.on ? "border-2 border-accent-climate bg-accent-climate/15 font-semibold" : "border border-tile-border bg-tile-fill"}`}
            >
              <span>Dégivrage</span>
              <span
                className={
                  c.defrost.status === "Voiture injoignable"
                    ? "font-semibold text-security-alert"
                    : "text-text-muted"
                }
              >
                {c.defrost.status ?? (c.defrost.on ? "En marche" : "Arrêté")}
              </span>
            </button>
            <Heater label="Siège gauche" control={c.seatLeft} />
            <Heater label="Siège droit" control={c.seatRight} />
            <Heater label="Volant" control={c.steeringWheel} />
          </div>
        </SectionCard>

        <SectionCard title="État" icon={<CarIcon />} stale={t.offline}>
          <div className="flex flex-col gap-2">
            <Row label="Verrou">{lockLabel(t.lock)}</Row>
            <Row label="Sentinelle">
              {onOffLabel(t.sentry, "Active", "Inactive")}
            </Row>
            <Row label="Portières">{openListLabel(t.doors)}</Row>
            <Row label="Vitres">{openListLabel(t.windows)}</Row>
            <Row label="Coffre">{coverLabel(t.trunk)}</Row>
            <Row label="Coffre avant">{coverLabel(t.frunk)}</Row>
            <Row label="Trappe de charge">{coverLabel(t.chargePort)}</Row>
            <Row label="Emplacement">{where ?? "—"}</Row>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}

/** One label / value line; a long value (open doors) wraps under, never clips. */
function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-label">
      <span className="shrink-0 text-text-muted">{label}</span>
      <span className="min-w-0 text-right font-semibold tabular-nums">
        {children}
      </span>
    </div>
  );
}

const STEP =
  "inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-md border border-tile-border bg-tile-fill text-title font-semibold text-text disabled:opacity-40";

/** A command's name, then its status (AD-19b) or its confirmed state. */
function CommandLabel({
  label,
  state,
  status,
}: {
  label: string;
  state: string;
  status: string | null;
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 text-label">
      <span className="shrink-0 text-text-muted">{label}</span>
      <span
        role={status ? "status" : undefined}
        className={`min-w-0 text-right font-semibold ${status === "Voiture injoignable" ? "text-security-alert" : ""}`}
      >
        {status ?? state}
      </span>
    </div>
  );
}

/**
 * A seat / wheel heater: its levels in words (decision D4), the active one
 * marked by a thicker outline and `aria-pressed`, never by colour alone.
 */
function Heater({ label, control }: { label: string; control: SelectControl }) {
  return (
    <div className="flex flex-col gap-1">
      <CommandLabel
        label={label}
        state={seatHeatLabel(control.value)}
        status={control.status}
      />
      <div
        role="group"
        aria-label={label}
        className="grid gap-1"
        style={{
          gridTemplateColumns: `repeat(${Math.max(1, control.options.length)}, minmax(0, 1fr))`,
        }}
      >
        {control.options.map((o) => {
          const active = o === control.value;
          return (
            <button
              key={o}
              type="button"
              aria-pressed={active}
              disabled={control.disabled}
              onClick={() => control.select(o)}
              className={`h-12 min-w-0 truncate rounded-md px-1 text-label disabled:opacity-40 ${active ? "border-2 border-accent-climate bg-accent-climate/15 font-semibold" : "border border-tile-border bg-tile-fill"}`}
            >
              {seatHeatLabel(o)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const clamp = (n: number | null) => Math.max(0, Math.min(100, n ?? 0));
