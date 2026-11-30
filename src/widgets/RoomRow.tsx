import { useNavigate } from "react-router-dom";
import { useHistory } from "@hakit/core";
import type { EntityName } from "@hakit/core";
import type { RoomId, Measure } from "../entities";
import { roomSensors, getRoom, roomBattery } from "../entities";
import { useEntityValue } from "../hakit/useEntityValue";
import { formatSensorValue, co2PillClass } from "./room-sensor-format";
import {
  gapLevel,
  gapClass,
  formatGap,
  roomReference,
  trendOf,
  TEMP_TREND_DELTA,
  CO2_TREND_DELTA,
  type Trend,
} from "./room-trend";
import { useClimateReading } from "./useClimateReading";
import { DropletIcon, Co2Icon, NoiseIcon, RoomIcon } from "./WeatherIcon";
import { OfflinePill } from "../ui/OfflinePill";
import { BatteryPill } from "../ui/BatteryPill";
import { Skeleton } from "../ui/Skeleton";

/** Trend window: the arrows compare to the value one hour ago (UX-DR34). */
const TREND_HOURS = 1;

const ARROW: Record<Trend, string> = { up: "↑", flat: "→", down: "↓" };
const ARROW_LABEL: Record<Trend, string> = {
  up: "en hausse",
  flat: "stable",
  down: "en baisse",
};

/**
 * ↑ → ↓ with an accessible name (the glyph alone is not enough). Without a
 * trend (no history yet, or offline) its room is KEPT, invisible — no jump.
 * Up / down wear the parent's colour; "stable" is muted, as in the mock.
 */
function TrendArrow({
  trend,
  box,
}: {
  trend: Trend | null;
  /** Width + font size: the glyph must fit its fixed box (the temperature's
   *  24px would overflow — measured by the WebKit layout test). */
  box: string;
}) {
  if (trend == null)
    return (
      <span aria-hidden className={`invisible inline-block text-center ${box}`}>
        →
      </span>
    );
  return (
    <span
      role="img"
      aria-label={ARROW_LABEL[trend]}
      className={`inline-block text-center ${box} ${trend === "flat" ? "text-text-muted" : ""}`}
    >
      {ARROW[trend]}
    </span>
  );
}

/**
 * RoomRow (Story 13.1, UX-DR34 since 13.2) — one room's Netatmo ambience as a
 * compact row of the home « Ambiance » card. The 24 h curve lives on the room
 * detail page only (UX delta B, decision 1).
 *
 * Three fixed-height levels (decision D1 of 13.2, mock v3):
 * - left: glyph + name (whole: the module battery moved to the third line,
 *   « Gaspard » was cut beside it — review 13.3); the CO₂ pill (air-quality band,
 *   1000/2000 ppm) with its 1 h arrow (±100 ppm); humidity, the dB for the
 *   Salon's sonomètre, and the bedroom module's battery;
 * - right: the temperature coloured by its GAP to the room's reference — the
 *   A/C setpoint upstairs, `SALON_TARGET_C` for the Salon — with its 1 h arrow
 *   (±0.3°), and under it the gap in words (« +1.6° / clim », « ≈ consigne »,
 *   « clim arrêtée »): colour is never alone (UX-DR14).
 *
 * The whole row is ONE button → `/room/:id`. Entity ids come from the central
 * mapping (AD-7); live state via `useEntityValue` (AD-3/AD-6). Obsolescence is
 * per entity, never blank: if ANY displayed measure is stale the row goes
 * dashed and keeps EVERY last value, attenuated — the temperature loses its
 * gap colour, the CO₂ pill its band colour, the arrows hide (a trend computed
 * on frozen data lies) — and the compact "Hors ligne" stamp (icon + HH:MM of
 * the oldest stale value) takes the gap text's place (decision F2 of 13.1).
 * Before the first data, skeletons. Fixed levels keep loading / offline / live
 * on the same footprint — no layout jump.
 */
export function RoomRow({ room }: { room: RoomId }) {
  const navigate = useNavigate();
  const info = getRoom(room);
  const sensors = roomSensors(room);
  const idFor = (m: Measure): EntityName =>
    (sensors.find((s) => s.measure === m)?.entityId ?? "unknown") as EntityName;

  // Called unconditionally, stable order (ids are static config). Rooms without
  // a sonomètre read the "unknown" sentinel for noise.
  const temperature = useEntityValue(idFor("temperature"));
  const co2 = useEntityValue(idFor("co2"));
  const humidity = useEntityValue(idFor("humidity"));
  const noise = useEntityValue(idFor("noise"));
  const hasNoise = sensors.some((s) => s.measure === "noise");
  // One-hour windows for the arrows only (never humidity / dB).
  const tempHistory = useHistory(idFor("temperature"), {
    hoursToShow: TREND_HOURS,
  }).entityHistory;
  const co2History = useHistory(idFor("co2"), {
    hoursToShow: TREND_HOURS,
  }).entityHistory;
  const reference = roomReference(info.floor, useClimateReading());

  const loading = temperature.loading;
  // Offline if ANY of the room's DISPLAYED sensors is stale, not only
  // temperature, so a single failing measure still surfaces the cue (AD-6, per
  // entity). The dB counts only where a sonomètre exists: elsewhere the
  // "unknown" sentinel is always stale.
  const shown = hasNoise
    ? [temperature, co2, humidity, noise]
    : [temperature, co2, humidity];
  const staleOnes = shown.filter((m) => m.isStale);
  const offline = !loading && staleOnes.length > 0;
  // The stamp dates the OLDEST stale value (ISO strings compare in time order;
  // all come from HA's UTC last_changed). Undefined if none was ever seen.
  const staleSince = staleOnes
    .map((m) => m.since)
    .filter((t): t is string => t != null && t !== "")
    .sort()[0];

  // Gap colour + text: only live, with a known reference and a value.
  const temp = Number(temperature.value);
  const hasTemp = temperature.value != null && Number.isFinite(temp);
  const gap =
    reference.kind !== "none" && hasTemp ? temp - reference.value : null;
  const tempClass = offline || gap == null ? "" : gapClass(gapLevel(gap));
  const tempTrend = offline
    ? null
    : trendOf(tempHistory, temperature.value, TEMP_TREND_DELTA);
  const co2Trend = offline
    ? null
    : trendOf(co2History, co2.value, CO2_TREND_DELTA);

  return (
    <button
      type="button"
      onClick={() => navigate(`/room/${room}`)}
      className={[
        "flex h-[72px] w-full shrink-0 cursor-pointer flex-col justify-center rounded-md border bg-tile-fill px-3 text-left",
        // One border-colour + one text-colour per state — never stack
        // conflicting utilities (Story 1.2 cascade lesson).
        offline
          ? "border-dashed border-stale text-stale-text"
          : "border-tile-border text-text",
      ].join(" ")}
    >
      {/* The grid sits on an inner span, `w-full`: WebKit does not stretch a
          child of a <button> flex container (see TileHeader), and a grid ON
          the button is not to be trusted there either. */}
      <span className="grid w-full grid-cols-[minmax(0,1fr)_auto] grid-rows-[22px_22px_16px] items-center gap-x-2 gap-y-0.5">
        <span className="col-start-1 row-start-1 flex min-w-0 items-center gap-2">
          <span className="shrink-0 text-text-muted">
            <RoomIcon kind={info.kind} size={18} />
          </span>
          <span className="min-w-0 flex-1 truncate text-label font-semibold">
            {info.label}
          </span>
        </span>

        <span className="col-start-2 row-span-2 row-start-1 justify-self-end">
          {loading ? (
            <Skeleton className="h-6 w-24" />
          ) : (
            <span
              className={`flex items-center gap-0.5 whitespace-nowrap text-numeric-lg font-semibold tabular-nums ${tempClass}`}
            >
              {formatSensorValue(temperature.value, 1)}{" "}
              {temperature.unit ?? "°C"}
              <TrendArrow trend={tempTrend} box="w-[18px] text-title" />
            </span>
          )}
        </span>

        <span className="col-start-1 row-start-2 flex min-w-0 items-center">
          {loading ? (
            <Skeleton className="h-4 w-24" />
          ) : (
            <span
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 text-meta font-semibold tabular-nums ${
                offline ? "border-stale" : co2PillClass(co2.value)
              }`}
            >
              <Co2Icon size={12} />
              {formatSensorValue(co2.value, 0)} ppm
              <TrendArrow trend={co2Trend} box="w-3" />
            </span>
          )}
        </span>

        <span className="col-start-1 row-start-3 flex min-w-0 items-center gap-2">
          {loading ? (
            <Skeleton className="h-3 w-20" />
          ) : (
            <span className="flex min-w-0 items-center gap-2 whitespace-nowrap text-meta tabular-nums text-text-muted">
              <span className="inline-flex items-center gap-1">
                <DropletIcon size={12} />
                {formatSensorValue(humidity.value, 0)} %
              </span>
              {hasNoise ? (
                <span className="inline-flex items-center gap-1">
                  <NoiseIcon size={12} />
                  {formatSensorValue(noise.value, 0)} {noise.unit ?? "dB"}
                </span>
              ) : null}
            </span>
          )}
          <BatteryPill entityId={roomBattery(room)} />
        </span>

        <span className="col-start-2 row-start-3 justify-self-end whitespace-nowrap text-caption font-semibold tabular-nums">
          {loading ? null : offline ? (
            <OfflinePill since={staleSince} compact />
          ) : reference.kind === "none" ? (
            <span className="text-text-muted">{reference.label}</span>
          ) : gap != null ? (
            <span className={tempClass}>{formatGap(gap, reference.kind)}</span>
          ) : null}
        </span>
      </span>
    </button>
  );
}
