import { useNavigate } from "react-router-dom";
import type { EntityName } from "@hakit/core";
import type { RoomId, Measure } from "../entities";
import { roomSensors, getRoom, roomBattery } from "../entities";
import { useEntityValue } from "../hakit/useEntityValue";
import { formatSensorValue, co2ColorClass } from "./room-sensor-format";
import { DropletIcon, Co2Icon, NoiseIcon, RoomIcon } from "./WeatherIcon";
import { OfflinePill } from "../ui/OfflinePill";
import { BatteryPill } from "../ui/BatteryPill";
import { Skeleton } from "../ui/Skeleton";

/**
 * RoomRow (Story 13.1, subset of UX-DR34) — one room's Netatmo ambience as a
 * compact row of the home « Ambiance » card. Replaces the floor-grouped
 * `RoomSensorCard`: the 24 h sparkline left the home (UX delta B, decision 1)
 * and lives on the room detail page only.
 *
 * Line 1: room glyph + name, module battery, temperature as the glance value
 * (neutral colour — the gap-to-setpoint colour and the trend arrows are 13.2).
 * Line 2: CO₂ (air-quality colour from the existing 1000/2000 ppm thresholds),
 * humidity, and the dB for the Salon's sonomètre.
 *
 * The whole row is ONE button → `/room/:id`. Entity ids come from the central
 * mapping (AD-7); live state via `useEntityValue` (AD-3/AD-6). Obsolescence is
 * per entity, never blank: if ANY displayed measure (temperature / CO₂ /
 * humidity, and the Salon's dB) is stale the row goes dashed and keeps EVERY
 * last value, attenuated (muted, the CO₂ loses its air-quality colour — a
 * stale colour would mislead), with a compact
 * "Hors ligne" pill (icon + HH:MM of the oldest stale value) at the end of
 * line 2 (decision Florian, 2026-11-27, as the old room card did). Before the
 * first data, skeletons.
 *
 * The pill is the compact variant: the full "Hors ligne · dernière donnée
 * HH:MM" is ~190px and does not fit beside the values. Fixed line heights keep
 * loading / offline / live on the same footprint — no layout jump.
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

  return (
    <button
      type="button"
      onClick={() => navigate(`/room/${room}`)}
      className={[
        "flex h-16 w-full shrink-0 cursor-pointer flex-col justify-center gap-1 rounded-md border bg-tile-fill px-3 text-left",
        // One border-colour + one text-colour per state — never stack
        // conflicting utilities (Story 1.2 cascade lesson).
        offline
          ? "border-dashed border-stale text-stale-text"
          : "border-tile-border text-text",
      ].join(" ")}
    >
      {/* `w-full` on both lines: WebKit does not stretch a flex item inside a
          <button> flex container (see TileHeader). */}
      <span className="flex h-8 w-full min-w-0 items-center gap-2">
        <span className="shrink-0 text-text-muted">
          <RoomIcon kind={info.kind} size={18} />
        </span>
        <span className="min-w-0 flex-1 truncate text-label font-semibold">
          {info.label}
        </span>
        <BatteryPill entityId={roomBattery(room)} />
        {loading ? (
          <Skeleton className="h-6 w-20" />
        ) : (
          <span className="shrink-0 text-numeric-lg font-semibold tabular-nums">
            {formatSensorValue(temperature.value, 1)} {temperature.unit ?? "°C"}
          </span>
        )}
      </span>

      <span className="flex h-5 w-full min-w-0 items-center">
        {loading ? (
          <Skeleton className="h-3 w-32" />
        ) : (
          <>
            <span className="flex min-w-0 items-center gap-2 whitespace-nowrap text-meta tabular-nums text-text-muted">
              <span
                className={`inline-flex items-center gap-1 ${
                  offline ? "" : co2ColorClass(co2.value)
                }`}
              >
                <Co2Icon size={12} />
                {formatSensorValue(co2.value, 0)} ppm
              </span>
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
            {offline ? (
              <span className="ml-auto shrink-0 pl-2">
                <OfflinePill since={staleSince} compact />
              </span>
            ) : null}
          </>
        )}
      </span>
    </button>
  );
}
