import { useEffect, useMemo, useRef, useState } from "react";
import { useEntity, useService } from "@hakit/core";
import type { EntityName } from "@hakit/core";
import { teslaConfig } from "../entities";
import { useOptimisticControl } from "../hakit/useOptimisticControl";
import { useOptimisticAttr } from "../hakit/useOptimisticAttr";
import {
  TESLA_CHARGE_LIMIT_STEPS,
  TESLA_CURRENT_COMMIT_MS,
  TESLA_CURRENT_MAX_A,
  TESLA_CURRENT_MIN_A,
} from "../config";
import {
  makeTeslaClimateModel,
  teslaNumberModel,
  teslaLockModel,
  teslaSelectModel,
  teslaSwitchModel,
  type TeslaClimateTarget,
} from "../state/control-model";
import { clampSetpoint, parseTemp } from "./climate-status";
import { chargeAction, commandStatus, lockGesture } from "./tesla-format";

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

export interface ChargeLimitControl extends CommandState {
  /** The limit (optimistic from the tap), or null if unknown. */
  readonly value: number | null;
  /** The tiers offered (80 / 100 %), within the entity's min / max. */
  readonly steps: readonly number[];
  select: (step: number) => void;
}

export interface ChargeCurrentControl extends CommandState {
  /** Amps shown: the local draft while tapping, else HA's (optimistic). */
  readonly value: number | null;
  readonly min: number;
  readonly max: number;
  /** Local; ONE command leaves `TESLA_CURRENT_COMMIT_MS` after the last tap. */
  bump: (dir: 1 | -1) => void;
}

export interface ChargeControl extends CommandState {
  /** The gesture offered, or none (D3). */
  readonly action: "start" | "stop" | null;
  /** Why there is none, when that helps (« Branchez la voiture… »). */
  readonly reason: string | null;
  run: () => void;
}

export interface LockControl extends CommandState {
  /** The lock state to show (optimistic « locked » from the tap). */
  readonly state: string | null;
  /** Keep the button mounted (disabled) while the command waits. */
  readonly showButton: boolean;
  /** « Verrouiller » is offered (unlocked / open); never an unlock (FR-T5). */
  readonly canLock: boolean;
  /** « Verrouillage… » / « Verrou bloqué », in words. */
  readonly note: string | null;
  run: () => void;
}

export interface TeslaControls {
  readonly climate: ClimateControl;
  readonly defrost: SwitchControl;
  readonly seatLeft: SelectControl;
  readonly seatRight: SelectControl;
  readonly steeringWheel: SelectControl;
  /** Story 12.3 — `/tesla` only (D2). */
  readonly chargeLimit: ChargeLimitControl;
  readonly chargeCurrent: ChargeCurrentControl;
  readonly charge: ChargeControl;
  /** Story 12.4 — lock ONLY, `/tesla` only (D1). */
  readonly lock: LockControl;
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
  chargingState = null,
  cable = null,
}: {
  asleep: boolean;
  offline: boolean;
  /** For the charge gesture (12.3): `sensor.…_en_charge` and the cable. */
  chargingState?: string | null;
  cable?: string | null;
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

  // ── Charge (Story 12.3) ────────────────────────────────────────────────
  // While ANY charge command waits, all three charge controls are blocked
  // (AC 5): a second send to a car that is waking is exactly what D4 avoids.
  // The current's commit timer reads this ref when it fires.
  const chargeBlockedRef = useRef(false);
  const limitPart = useChargeLimit(t.chargeLimit, asleep, offline);
  const currentPart = useChargeCurrent(
    t.chargeCurrent,
    asleep,
    offline,
    chargeBlockedRef,
  );
  const sw = useOptimisticControl(
    t.chargeSwitch as EntityName,
    teslaSwitchModel,
  );
  const chargeBusy = limitPart.pending || currentPart.pending || sw.isPending;
  chargeBlockedRef.current = offline || chargeBusy;

  const chargeLimit: ChargeLimitControl = {
    ...limitPart.control,
    disabled: limitPart.control.disabled || chargeBusy,
    select: (step) => {
      if (!chargeBusy) limitPart.control.select(step);
    },
  };
  const chargeCurrent: ChargeCurrentControl = {
    ...currentPart.control,
    disabled: currentPart.control.disabled || chargeBusy,
    bump: (dir) => {
      if (!chargeBusy) currentPart.control.bump(dir);
    },
  };

  const { action, reason } = chargeAction({ state: chargingState, cable });
  // The switch can echo before `sensor.…_en_charge` refreshes: once the
  // switch already says what the action asks for, the request is in — no
  // live « Arrêter » inviting a second send (review P1-1).
  const requested =
    (action === "stop" && sw.displayState === "off") ||
    (action === "start" && sw.displayState === "on");
  const pendingStatus = commandStatus({
    pending: sw.isPending,
    failed: sw.failed,
    asleep,
  });
  const chargeDisabled = offline || sw.isStale || chargeBusy || requested;
  const charge: ChargeControl = {
    action,
    reason,
    status:
      pendingStatus ??
      (requested
        ? action === "stop"
          ? "Arrêt demandé"
          : "Charge demandée"
        : null),
    disabled: chargeDisabled,
    run: () => {
      if (chargeDisabled || !action) return;
      sw.send(action === "start" ? "on" : "off");
    },
  };

  // ── Lock (Story 12.4) — LOCK ONLY, by construction (FR-T5) ────────────
  const lk = useOptimisticControl(t.lock as EntityName, teslaLockModel);
  const gesture = lockGesture(lk.displayState);
  const lockDisabled = offline || lk.isStale || lk.isPending;
  const lock: LockControl = {
    state: lk.displayState,
    // Mounted while waiting too (disabled): the button must not vanish under
    // the finger, nor take VoiceOver's focus with it (review P2-2).
    showButton: gesture.canLock || lk.isPending,
    canLock: gesture.canLock,
    note: gesture.note,
    status: commandStatus({ pending: lk.isPending, failed: lk.failed, asleep }),
    disabled: lockDisabled,
    run: () => {
      if (!lockDisabled && gesture.canLock) lk.send("locked");
    },
  };

  return {
    lock,
    climate,
    defrost,
    seatLeft: useSelectControl(t.seatLeft, asleep, offline),
    seatRight: useSelectControl(t.seatRight, asleep, offline),
    steeringWheel: useSelectControl(t.steeringWheel, asleep, offline),
    chargeLimit,
    chargeCurrent,
    charge,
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

const num = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : Number(v);
  return v != null && v !== "" && Number.isFinite(n) ? n : null;
};

/** The entity's own bounds (`number` attributes min / max). */
function useNumberBounds(id: string): {
  min: number | null;
  max: number | null;
} {
  const entity = useEntity(id as EntityName, { returnNullIfNotFound: true });
  const attrs = (entity?.attributes ?? {}) as { min?: unknown; max?: unknown };
  return { min: num(attrs.min), max: num(attrs.max) };
}

/** The charge limit, by tiers (12.3, D1): one tap = one command. */
function useChargeLimit(
  id: string,
  asleep: boolean,
  offline: boolean,
): { control: ChargeLimitControl; pending: boolean } {
  const { min, max } = useNumberBounds(id);
  const ctl = useOptimisticControl(id as EntityName, teslaNumberModel);
  const value = num(ctl.displayState);
  const steps = TESLA_CHARGE_LIMIT_STEPS.filter(
    (s) => (min == null || s >= min) && (max == null || s <= max),
  );
  const disabled = offline || ctl.isStale || ctl.isPending;
  return {
    pending: ctl.isPending,
    control: {
      value,
      steps,
      status: commandStatus({
        pending: ctl.isPending,
        failed: ctl.failed,
        asleep,
      }),
      disabled,
      select: (step) => {
        if (!disabled && step !== value && steps.includes(step))
          ctl.send(String(step));
      },
    },
  };
}

/**
 * The charge current (12.3, Florian's addition): −/+ edit a LOCAL draft;
 * ONE command leaves `TESLA_CURRENT_COMMIT_MS` after the last tap, so a few
 * taps never wake the car several times. Bounded by 8-16 A and the entity.
 *
 * Review fixes: a change of HA's value during the draft (Tesla app) drops the
 * draft and wins (P2-2); the commit re-checks the LIVE value and whether the
 * controls are blocked (offline, a charge command waiting — P2-1, P2-4);
 * leaving the page mid-draft still sends the chosen value (P2-3).
 */
function useChargeCurrent(
  id: string,
  asleep: boolean,
  offline: boolean,
  blockedRef: { readonly current: boolean },
): { control: ChargeCurrentControl; pending: boolean } {
  const bounds = useNumberBounds(id);
  const ctl = useOptimisticControl(id as EntityName, teslaNumberModel);
  const [draft, setDraft] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingNext = useRef<number | null>(null);
  const confirmed = num(ctl.displayState);
  const confirmedRef = useRef(confirmed);
  const sendRef = useRef(ctl.send);
  useEffect(() => {
    sendRef.current = ctl.send;
    confirmedRef.current = confirmed;
  });

  const commit = () => {
    timer.current = null;
    const next = pendingNext.current;
    pendingNext.current = null;
    setDraft(null);
    if (next == null || blockedRef.current) return;
    if (next !== confirmedRef.current) sendRef.current(String(next));
  };

  // HA's value moved (Tesla app, another screen): it wins over the draft.
  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    pendingNext.current = null;
    setDraft(null);
  }, [confirmed]);

  // Leaving mid-draft: send what the user chose rather than drop it.
  useEffect(
    () => () => {
      if (timer.current) {
        clearTimeout(timer.current);
        const next = pendingNext.current;
        if (
          next != null &&
          !blockedRef.current &&
          next !== confirmedRef.current
        )
          sendRef.current(String(next));
      }
    },
    [blockedRef],
  );

  const min = Math.max(TESLA_CURRENT_MIN_A, bounds.min ?? TESLA_CURRENT_MIN_A);
  const max = Math.min(TESLA_CURRENT_MAX_A, bounds.max ?? TESLA_CURRENT_MAX_A);
  const value = draft ?? confirmed;
  const disabled = offline || ctl.isStale || ctl.isPending;
  return {
    pending: ctl.isPending,
    control: {
      value,
      min,
      max,
      status: commandStatus({
        pending: ctl.isPending,
        failed: ctl.failed,
        asleep,
      }),
      disabled,
      bump: (dir) => {
        if (disabled) return;
        const base = value ?? min;
        const next = Math.min(max, Math.max(min, Math.round(base) + dir));
        pendingNext.current = next;
        setDraft(next);
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(commit, TESLA_CURRENT_COMMIT_MS);
      },
    },
  };
}
