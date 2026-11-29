import { useEffect, useMemo, useRef, useState } from "react";
import { useEntity, useService } from "@hakit/core";
import type { EntityName } from "@hakit/core";
import { teslaConfig } from "../entities";
import { useOptimisticControl } from "../hakit/useOptimisticControl";
import { useOptimisticAttr } from "../hakit/useOptimisticAttr";
import {
  makeTeslaClimateModel,
  teslaSelectModel,
  teslaSwitchModel,
  type TeslaClimateTarget,
} from "../state/control-model";
import { clampSetpoint, parseTemp } from "./climate-status";
import { commandStatus } from "./tesla-format";

/** Default setpoint when HA has none yet (decision of the story, AC 4). */
const DEFAULT_SETPOINT = 21;
/** Same coalescing as the house A/C setpoint (`useClimate`). */
const SETPOINT_DEBOUNCE_MS = 500;

interface ClimateAttrs {
  temperature?: number | string;
  hvac_modes?: string[];
  min_temp?: number;
  max_temp?: number;
  target_temp_step?: number;
}

export interface CommandState {
  /** « Réveil de la voiture… » / « Envoi… » / « Voiture injoignable » / null. */
  readonly status: string | null;
  /** Socket lost, hero offline, or the entity itself unavailable (AD-6). */
  readonly disabled: boolean;
}

export interface ClimateControl extends CommandState {
  /** Running (optimistic: true from the « Lancer » tap). */
  readonly on: boolean;
  /** The setpoint shown: local while off, HA's (optimistic) while running. */
  readonly setpoint: number;
  /** −/+ : local only while off — a step never wakes the car (AC 4). */
  bump: (dir: 1 | -1) => void;
  /** ONE `set_temperature` with the setpoint AND the mode (one wake). */
  launch: () => void;
  stop: () => void;
}

export interface SwitchControl extends CommandState {
  readonly on: boolean;
  toggle: () => void;
}

export interface SelectControl extends CommandState {
  readonly value: string | null;
  readonly options: readonly string[];
  select: (option: string) => void;
}

export interface TeslaControls {
  readonly climate: ClimateControl;
  readonly defrost: SwitchControl;
  readonly seatLeft: SelectControl;
  readonly seatRight: SelectControl;
  readonly steeringWheel: SelectControl;
}

/**
 * The Tesla's cabin commands (Story 12.2, FR-T3, AD-5/AD-11/AD-19b), shared by
 * the home card and `/tesla` so the rules live in ONE place. Each command goes
 * through `useOptimisticControl` with a Tesla model (vehicle timeout); its
 * status says « Réveil de la voiture… » while the car sleeps and the command
 * waits — never a failure before the timeout.
 *
 * `asleep` / `offline` come from `useTesla()` (status sensor, hero entity).
 */
export function useTeslaControls({
  asleep,
  offline,
}: {
  asleep: boolean;
  offline: boolean;
}): TeslaControls {
  const t = teslaConfig();

  // ── Cabin climate ──────────────────────────────────────────────────────
  const climateEntity = useEntity(t.climate as EntityName, {
    returnNullIfNotFound: true,
  });
  const attrs = (climateEntity?.attributes ?? {}) as ClimateAttrs;
  const confirmedSetpoint = parseTemp(attrs.temperature);
  const onMode = ((attrs.hvac_modes ?? []).find((m) => m !== "off") ??
    "heat_cool") as TeslaClimateTarget;

  // The value « Lancer » sends, read by the model at send time.
  const setpointRef = useRef(DEFAULT_SETPOINT);
  const model = useMemo(
    () => makeTeslaClimateModel(() => setpointRef.current),
    [],
  );
  const clim = useOptimisticControl<"climate", TeslaClimateTarget>(
    t.climate as EntityName,
    model,
  );
  const climateSvc = useService("climate");
  const [attrSetpoint, commitSetpoint] = useOptimisticAttr<number>(
    confirmedSetpoint,
    (v) =>
      climateSvc.setTemperature({
        target: t.climate,
        serviceData: { temperature: v },
      }),
    SETPOINT_DEBOUNCE_MS,
  );
  const [localSetpoint, setLocalSetpoint] = useState<number | null>(null);
  // The value sent by « Lancer », shown until HA echoes it (review P1-1): the
  // mode echo can arrive before the temperature attribute, and the attribute
  // overlay knows nothing of a launch.
  const [launched, setLaunched] = useState<number | null>(null);

  // Any move of HA's setpoint — the launch's echo, or a change from the Tesla
  // app — retires both the held launch value and an old local one: HA's
  // value is the truth again (review P1-1, P2-1).
  useEffect(() => {
    setLocalSetpoint(null);
    setLaunched(null);
  }, [confirmedSetpoint]);
  // A launch that failed or was undone by HA no longer holds the display.
  useEffect(() => {
    if (clim.failed) setLaunched(null);
  }, [clim.failed]);

  const mode = clim.displayState;
  const on =
    mode != null &&
    mode !== "off" &&
    mode !== "unavailable" &&
    mode !== "unknown";
  const setpoint =
    launched != null && on
      ? launched
      : on
        ? (attrSetpoint ?? DEFAULT_SETPOINT)
        : (localSetpoint ?? confirmedSetpoint ?? DEFAULT_SETPOINT);
  setpointRef.current = setpoint;
  // Blocked while a command waits (wake: 10-30 s): a re-tap would send a
  // second command to a car that is just waking — « Arrêter » cancelling the
  // launch, or a −/+ fighting it (review P1-2, P2-2).
  const climDisabled = offline || clim.isStale || clim.isPending;

  const climate: ClimateControl = {
    on,
    setpoint,
    status: commandStatus({
      pending: clim.isPending,
      failed: clim.failed,
      asleep,
    }),
    disabled: climDisabled,
    bump: (dir) => {
      if (climDisabled) return;
      const next = clampSetpoint(
        setpoint + dir * (attrs.target_temp_step ?? 0.5),
        attrs.min_temp,
        attrs.max_temp,
        attrs.target_temp_step,
      );
      if (on) commitSetpoint(next);
      else setLocalSetpoint(next);
    },
    launch: () => {
      if (climDisabled) return;
      setpointRef.current = setpoint;
      // Hold it only if HA does not already have it (else nothing would ever
      // move HA's value to retire the hold).
      setLaunched(setpoint === confirmedSetpoint ? null : setpoint);
      clim.send(onMode);
    },
    stop: () => {
      if (climDisabled) return;
      clim.send("off");
    },
  };

  // ── Defrost ────────────────────────────────────────────────────────────
  const def = useOptimisticControl(t.defrost as EntityName, teslaSwitchModel);
  const defrostOn = def.displayState === "on";
  const defrostDisabled = offline || def.isStale;
  const defrost: SwitchControl = {
    on: defrostOn,
    status: commandStatus({
      pending: def.isPending,
      failed: def.failed,
      asleep,
    }),
    disabled: defrostDisabled,
    toggle: () => {
      if (!defrostDisabled) def.send(defrostOn ? "off" : "on");
    },
  };

  return {
    climate,
    defrost,
    seatLeft: useSelectControl(t.seatLeft, asleep, offline),
    seatRight: useSelectControl(t.seatRight, asleep, offline),
    steeringWheel: useSelectControl(t.steeringWheel, asleep, offline),
  };
}

/** One `select` heater (seat or wheel), its options read from HA. */
function useSelectControl(
  id: string,
  asleep: boolean,
  offline: boolean,
): SelectControl {
  const entity = useEntity(id as EntityName, { returnNullIfNotFound: true });
  const ctl = useOptimisticControl(id as EntityName, teslaSelectModel);
  const options = ((entity?.attributes as { options?: string[] } | undefined)
    ?.options ?? []) as readonly string[];
  const disabled = offline || ctl.isStale;
  return {
    value: ctl.displayState,
    options,
    status: commandStatus({
      pending: ctl.isPending,
      failed: ctl.failed,
      asleep,
    }),
    disabled,
    select: (option) => {
      if (!disabled && options.includes(option)) ctl.send(option);
    },
  };
}
