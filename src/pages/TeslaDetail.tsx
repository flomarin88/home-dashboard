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

/**
 * /tesla (Story 12.1, UX-DR33) — three cards, Recharge · Habitacle · État,
 * READ-ONLY: every state is text, nothing looks like a switch (Nielsen 4);
 * the controls of the mock arrive with 12.2 (cabin) and 12.3 (charge). A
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
          <div className="flex flex-col gap-2">
            <div className="flex justify-between gap-2">
              <Temp label="Dedans" value={formatTemp(t.insideTemp)} />
              <Temp label="Dehors" value={formatTemp(t.outsideTemp)} />
            </div>
            <Row label="Climatisation">
              {climateLabel(t.climate, t.climateTarget)}
            </Row>
            <Row label="Dégivrage">
              {onOffLabel(t.defrost, "En marche", "Arrêté")}
            </Row>
            <Row label="Siège gauche">{seatHeatLabel(t.seatLeft)}</Row>
            <Row label="Siège droit">{seatHeatLabel(t.seatRight)}</Row>
            <Row label="Volant">{seatHeatLabel(t.steeringWheel)}</Row>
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

function Temp({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col">
      <span className="text-meta text-text-muted">{label}</span>
      <span className="text-[28px] leading-tight font-semibold tabular-nums">
        {value}
      </span>
    </div>
  );
}

const clamp = (n: number | null) => Math.max(0, Math.min(100, n ?? 0));
