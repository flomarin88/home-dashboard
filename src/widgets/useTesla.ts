import { useEntity, useHass } from "@hakit/core";
import type { EntityName } from "@hakit/core";
import { teslaConfig, type LabelledEntity } from "../entities";
import { useEntityValue, type EntityValue } from "../hakit/useEntityValue";

type State = string | null;

/** One optional entity: its state, never its staleness (piège 3). */
function useStateOf(id: string | undefined): State {
  return (
    useEntity((id ?? "unknown") as EntityName, { returnNullIfNotFound: true })
      ?.state ?? null
  );
}

/** The four doors or windows, in config order (the mapping test pins 4). */
function useFour(
  list: readonly LabelledEntity[],
): { label: string; state: State }[] {
  const states = [
    useStateOf(list[0]?.entityId),
    useStateOf(list[1]?.entityId),
    useStateOf(list[2]?.entityId),
    useStateOf(list[3]?.entityId),
  ];
  return list.map((e, i) => ({ label: e.label, state: states[i] ?? null }));
}

export interface TeslaReading {
  /** The HERO (battery level): the only entity whose staleness counts. */
  readonly hero: EntityValue;
  /** Socket lost or hero unknown, NOT the first connection (`pending`). */
  readonly offline: boolean;
  readonly range: State;
  readonly chargingState: State;
  readonly chargeEndsAt: State;
  readonly chargeLimit: State;
  readonly chargerPower: State;
  readonly chargeRate: State;
  readonly energyAdded: State;
  readonly cable: State;
  readonly status: State;
  /** `last_changed` of the status sensor — when the car fell asleep. */
  readonly statusSince: string | undefined;
  readonly insideTemp: State;
  readonly outsideTemp: State;
  readonly climate: State;
  readonly climateTarget: unknown;
  readonly defrost: State;
  readonly seatLeft: State;
  readonly seatRight: State;
  readonly steeringWheel: State;
  readonly lock: State;
  readonly sentry: State;
  readonly doors: { label: string; state: State }[];
  readonly windows: { label: string; state: State }[];
  readonly trunk: State;
  readonly frunk: State;
  readonly chargePort: State;
  /** The tracker's STATE only — its lat/long attributes are never read. */
  readonly location: State;
}

/**
 * Every Tesla value the card and `/tesla` show (Story 12.1), read-only. The
 * hero goes through `useEntityValue` (AD-6: last known value, staleness);
 * every other entity is a plain state read, so a field without object
 * (`temps_avant_la_charge_complete` is `unavailable` whenever the car does
 * not charge) never turns the surface « Hors ligne ».
 */
export function useTesla(): TeslaReading {
  const t = teslaConfig();
  const hero = useEntityValue(t.batteryLevel as EntityName);
  const status = useHass((s) => s.connectionStatus);
  const statusEntity = useEntity(t.online as EntityName, {
    returnNullIfNotFound: true,
  });
  const climateEntity = useEntity(t.climate as EntityName, {
    returnNullIfNotFound: true,
  });
  return {
    hero,
    offline: hero.isStale && status !== "pending",
    range: useStateOf(t.range),
    chargingState: useStateOf(t.chargingState),
    chargeEndsAt: useStateOf(t.chargeEndsAt),
    chargeLimit: useStateOf(t.chargeLimit),
    chargerPower: useStateOf(t.chargerPower),
    chargeRate: useStateOf(t.chargeRate),
    energyAdded: useStateOf(t.energyAdded),
    cable: useStateOf(t.cable),
    status: statusEntity?.state ?? null,
    statusSince: statusEntity?.last_changed,
    insideTemp: useStateOf(t.insideTemp),
    outsideTemp: useStateOf(t.outsideTemp),
    climate: climateEntity?.state ?? null,
    climateTarget: (
      climateEntity?.attributes as { temperature?: unknown } | undefined
    )?.temperature,
    defrost: useStateOf(t.defrost),
    seatLeft: useStateOf(t.seatLeft),
    seatRight: useStateOf(t.seatRight),
    steeringWheel: useStateOf(t.steeringWheel),
    lock: useStateOf(t.lock),
    sentry: useStateOf(t.sentry),
    doors: useFour(t.doors),
    windows: useFour(t.windows),
    trunk: useStateOf(t.trunk),
    frunk: useStateOf(t.frunk),
    chargePort: useStateOf(t.chargePort),
    location: useStateOf(t.location),
  };
}
