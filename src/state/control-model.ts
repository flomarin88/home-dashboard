import type { AllDomains, HassEntityWithService } from "@hakit/core";
import { TESLA_COMMAND_TIMEOUT_MS } from "../config";

/**
 * A per-domain control model (AD-5). It carries the domain-specific knowledge
 * the generic optimistic hook (`useOptimisticControl`) needs, so the hook stays
 * agnostic and every Epic 2 domain (lights, shutters, climate, vacuum, alarm)
 * plugs in by supplying one of these — no duplicated optimistic logic.
 *
 *  - `isConverged`  : confirmed HA state == the intended target?
 *  - `isTransitional`: a legitimate in-progress state (e.g. cover opening) that
 *                      is NOT a failure and must keep the intent alive (AD-5).
 *  - `apply`        : issue the intent via HA services ONLY (AD-4).
 *  - `timeoutMs`    : how long to wait for convergence before declaring failure.
 *
 * `T extends string`: the optimistic target is a HA **state token** (always a
 * string — `on`/`off`, `open`/`closed`, `heat`/`cool`/`off`, …), so it composes
 * with the confirmed `entity.state` without lying about its type. Numeric
 * attributes (brightness, setpoint, position) are a separate concern, not this
 * hook's `displayState`.
 */
export interface ControlModel<D extends AllDomains, T extends string> {
  readonly domain: D;
  isConverged(target: T, state: string): boolean;
  isTransitional?(state: string): boolean;
  apply(entity: HassEntityWithService<D>, target: T): void;
  readonly timeoutMs: number;
}

export type LightTarget = "on" | "off";

/**
 * Lights (FR2): on/off is instantaneous — no transitional state. Convergence is
 * plain state equality; `apply` uses `turn_on`/`turn_off` (not `toggle`) so the
 * command is deterministic toward the intended target.
 */
export const lightModel: ControlModel<"light", LightTarget> = {
  domain: "light",
  timeoutMs: 5000,
  isConverged: (target, state) => state === target,
  apply: (entity, target) =>
    target === "on" ? entity.service.turnOn() : entity.service.turnOff(),
};

/** Desired vacuum state from the three actions: start / stop / return-to-base. */
export type VacuumTarget = "cleaning" | "idle" | "docked";

/**
 * Vacuum (FR10, Story 2.7): three actions mapped to target states. `returning`
 * (the trip back to the dock) is transitional — a long dock trip must not
 * time-out into a failure (AD-5). Convergence is plain state equality.
 */
export const vacuumModel: ControlModel<"vacuum", VacuumTarget> = {
  domain: "vacuum",
  // The command should take effect within ~10s; the long `returning` trip is
  // transitional, so it never fails the timeout.
  timeoutMs: 10000,
  isConverged: (target, state) => state === target,
  isTransitional: (state) => state === "returning",
  apply: (entity, target) => {
    // 'cleaning' (start) is issued by VacuumTile — it presses the "Quotidien"
    // button, a DIFFERENT entity than this vacuum, so it can't go through
    // `entity.service` here. This model only owns the vacuum-native actions.
    if (target === "docked") entity.service.returnToBase();
    else if (target === "idle") entity.service.stop();
  },
};

/**
 * Climate hvac_mode targets (FR6, Story 2.6). The real capabilities of Florian's
 * Daikin Onecta unit. NOTE: HA's "Auto" is `heat_cool`, NOT `auto` — the entity
 * exposes heat_cool/heat/cool/dry/fan_only/off.
 */
export type ClimateModeTarget =
  "off" | "heat" | "cool" | "heat_cool" | "dry" | "fan_only";

/**
 * Climate mode / on-off (FR6, Story 2.6). Only the hvac_mode is a state token, so
 * only it goes through the generic optimistic hook: `entity.state` of a climate
 * entity IS the current hvac_mode, so convergence is plain state equality. The
 * numeric setpoint and the fan/swing attributes are NOT this model's concern —
 * they get a component-local overlay in ClimateTile (they can't share the single
 * per-entity pending slot with the mode intent, AD-11).
 *
 * No `isTransitional`: an hvac_mode change is immediate in HA state. AD-5's
 * "target ≠ current" transitional case for climate is about the *temperature*
 * (setpoint vs ambient), handled by the tile's overlay, not here.
 *
 * `timeoutMs` is LARGE (2 min), NOT the ~5s of local domains: Onecta is a polled
 * cloud integration, so the HA echo arrives far later than a local light's. A
 * short timeout would `setFailed(true)` before every echo → a false "Échec" on
 * each mode change. A large timeout means "Échec" only on a genuine loss. Tune to
 * the real poll interval at device-proof.
 */
export const climateModel: ControlModel<"climate", ClimateModeTarget> = {
  domain: "climate",
  timeoutMs: 120000,
  isConverged: (target, state) => state === target,
  apply: (entity, target) =>
    entity.service.setHvacMode({ serviceData: { hvac_mode: target } }),
};

/**
 * Tesla cabin climate (Story 12.2, FR-T3, AD-19b). The target is the hvac
 * mode token (`heat_cool` on, `off`); the setpoint travels WITH the start:
 * « Lancer la clim à N° » is ONE `set_temperature` carrying `temperature` and
 * `hvac_mode`, so a sleeping car is woken once, not twice. `getSetpoint` is
 * read at send time (the local −/+ value). Stopping is `set_hvac_mode: off`.
 *
 * Timeout = `TESLA_COMMAND_TIMEOUT_MS`: the wake is part of the wait.
 */
/** The car's hvac modes (HA's set; the real list is read in Task 0.4). */
export type TeslaClimateTarget = ClimateModeTarget | "auto";

export function makeTeslaClimateModel(
  getSetpoint: () => number,
): ControlModel<"climate", TeslaClimateTarget> {
  return {
    domain: "climate",
    timeoutMs: TESLA_COMMAND_TIMEOUT_MS,
    isConverged: (target, state) => state === target,
    apply: (entity, target) =>
      target === "off"
        ? entity.service.setHvacMode({ serviceData: { hvac_mode: "off" } })
        : entity.service.setTemperature({
            serviceData: { temperature: getSetpoint(), hvac_mode: target },
          }),
  };
}

/** Tesla on/off switches — the defrost (Story 12.2). */
export const teslaSwitchModel: ControlModel<"switch", "on" | "off"> = {
  domain: "switch",
  timeoutMs: TESLA_COMMAND_TIMEOUT_MS,
  isConverged: (target, state) => state === target,
  apply: (entity, target) =>
    target === "on" ? entity.service.turnOn() : entity.service.turnOff(),
};

/** Tesla `select` heaters — front seats and steering wheel (Story 12.2). */
export const teslaSelectModel: ControlModel<"select", string> = {
  domain: "select",
  timeoutMs: TESLA_COMMAND_TIMEOUT_MS,
  isConverged: (target, state) => state === target,
  apply: (entity, target) =>
    entity.service.selectOption({ serviceData: { option: target } }),
};

/**
 * Tesla `number` settings — the charge limit and the charge current (Story
 * 12.3). The target is the value as text (a state token, like every model);
 * convergence is NUMERIC because HA may echo « 80.0 » for « 80 » — a text
 * comparison would end every tier in « Voiture injoignable ».
 */
export const teslaNumberModel: ControlModel<"number", string> = {
  domain: "number",
  timeoutMs: TESLA_COMMAND_TIMEOUT_MS,
  isConverged: (target, state) => {
    const t = Number(target);
    const s = Number(state);
    return Number.isFinite(t) && Number.isFinite(s) && t === s;
  },
  apply: (entity, target) =>
    // HA coerces the value itself (`vol.Coerce(float)`); @hakit types it as text.
    entity.service.setValue({ serviceData: { value: target } }),
};

/**
 * Tesla lock — LOCK ONLY (Story 12.4, FR-T5). The kiosk is a shared wall
 * screen within children's reach: it may lock the car, never unlock or open
 * it. The model's only target is `"locked"` (a wider type fails `npm run
 * typecheck`, see `control-model.type-check.ts`) and `apply` calls `lock()`
 * only. That does NOT make unlocking impossible — HA's lock entity still
 * exposes `unlock` / `open` — so `no-unlock.test.ts` reads every source and
 * fails on any unlock / open token (detection, level 3). `locking` is
 * transitional: a slow lock is not a failure.
 */
export const teslaLockModel: ControlModel<"lock", "locked"> = {
  domain: "lock",
  timeoutMs: TESLA_COMMAND_TIMEOUT_MS,
  isConverged: (target, state) => state === target,
  isTransitional: (state) => state === "locking",
  apply: (entity) => entity.service.lock(),
};

/**
 * Automations (Story 13.3, FR-H3) — « Suspendre » is `automation.turn_off`,
 * « Réactiver » `automation.turn_on`. HA flips the state at once, hence the 5 s
 * of a local domain. `turn_off` also stops a run in progress (HA's default
 * `stop_actions: true`) — what a parent pausing it expects. `automation.trigger`
 * is never called: running an automation without its conditions is not a
 * kiosk gesture (AD-4). No undo toast (D4): a second tap on the pill reverts.
 */
export const automationModel: ControlModel<"automation", "on" | "off"> = {
  domain: "automation",
  timeoutMs: 5000,
  isConverged: (target, state) => state === target,
  apply: (entity, target) =>
    target === "on" ? entity.service.turnOn() : entity.service.turnOff(),
};
