import { describe, it, expect, vi } from "vitest";
import type { HassEntityWithService } from "@hakit/core";
import {
  lightModel,
  vacuumModel,
  climateModel,
  makeTeslaClimateModel,
  teslaSwitchModel,
  teslaSelectModel,
  teslaNumberModel,
  teslaLockModel,
  automationModel,
} from "./control-model";
import { TESLA_COMMAND_TIMEOUT_MS } from "../config";

describe("lightModel (AD-5 / AD-4)", () => {
  it("converges when confirmed state equals the target", () => {
    expect(lightModel.isConverged("on", "on")).toBe(true);
    expect(lightModel.isConverged("on", "off")).toBe(false);
    expect(lightModel.isConverged("off", "off")).toBe(true);
  });

  it("has no transitional state (on/off is instantaneous)", () => {
    expect(lightModel.isTransitional).toBeUndefined();
  });

  it("apply issues turn_on / turn_off via HA services only (AD-4)", () => {
    const turnOn = vi.fn();
    const turnOff = vi.fn();
    const entity = {
      service: { turnOn, turnOff },
    } as unknown as HassEntityWithService<"light">;

    lightModel.apply(entity, "on");
    expect(turnOn).toHaveBeenCalledOnce();
    expect(turnOff).not.toHaveBeenCalled();

    lightModel.apply(entity, "off");
    expect(turnOff).toHaveBeenCalledOnce();
  });
});

describe("vacuumModel (AD-5 / AD-4)", () => {
  it("converges on state equality", () => {
    expect(vacuumModel.isConverged("cleaning", "cleaning")).toBe(true);
    expect(vacuumModel.isConverged("docked", "returning")).toBe(false);
    expect(vacuumModel.isConverged("idle", "idle")).toBe(true);
  });

  it('treats "returning" as transitional (the dock trip is not a failure)', () => {
    expect(vacuumModel.isTransitional?.("returning")).toBe(true);
    expect(vacuumModel.isTransitional?.("cleaning")).toBe(false);
    expect(vacuumModel.isTransitional?.("docked")).toBe(false);
  });

  it("maps the vacuum-native targets to their HA services; start is external (AD-4)", () => {
    const start = vi.fn();
    const stop = vi.fn();
    const returnToBase = vi.fn();
    const entity = {
      service: { start, stop, returnToBase },
    } as unknown as HassEntityWithService<"vacuum">;

    vacuumModel.apply(entity, "docked");
    expect(returnToBase).toHaveBeenCalledOnce();

    vacuumModel.apply(entity, "idle");
    expect(stop).toHaveBeenCalledOnce();

    // 'cleaning' is a no-op here — the widget presses the "Quotidien" button.
    vacuumModel.apply(entity, "cleaning");
    expect(start).not.toHaveBeenCalled();
  });
});

describe("climateModel (AD-5 / AD-4, Story 2.6)", () => {
  it("converges on hvac_mode state equality", () => {
    expect(climateModel.isConverged("heat", "heat")).toBe(true);
    expect(climateModel.isConverged("heat", "off")).toBe(false);
    expect(climateModel.isConverged("heat_cool", "heat_cool")).toBe(true);
    expect(climateModel.isConverged("off", "off")).toBe(true);
  });

  it("has no transitional mode (hvac_mode change is immediate in HA state)", () => {
    expect(climateModel.isTransitional).toBeUndefined();
  });

  it("uses a large timeout (cloud poll ≫ local latency; avoids false Échec)", () => {
    expect(climateModel.timeoutMs).toBeGreaterThanOrEqual(60000);
  });

  it("apply issues set_hvac_mode with the target mode via HA services only (AD-4)", () => {
    const setHvacMode = vi.fn();
    const entity = {
      service: { setHvacMode },
    } as unknown as HassEntityWithService<"climate">;

    climateModel.apply(entity, "cool");
    expect(setHvacMode).toHaveBeenCalledWith({
      serviceData: { hvac_mode: "cool" },
    });

    climateModel.apply(entity, "off");
    expect(setHvacMode).toHaveBeenCalledWith({
      serviceData: { hvac_mode: "off" },
    });
  });
});

describe("Tesla models (Story 12.2, AD-19b)", () => {
  it("all use the vehicle's own timeout, never another domain's", () => {
    const climate = makeTeslaClimateModel(() => 21);
    for (const m of [climate, teslaSwitchModel, teslaSelectModel]) {
      expect(m.timeoutMs).toBe(TESLA_COMMAND_TIMEOUT_MS);
    }
    expect(TESLA_COMMAND_TIMEOUT_MS).not.toBe(climateModel.timeoutMs);
    expect(TESLA_COMMAND_TIMEOUT_MS).not.toBe(lightModel.timeoutMs);
  });

  it("climate: starting sends ONE set_temperature carrying the setpoint AND the mode", () => {
    const setTemperature = vi.fn();
    const setHvacMode = vi.fn();
    const entity = {
      service: { setTemperature, setHvacMode },
    } as unknown as HassEntityWithService<"climate">;
    let setpoint = 21;
    const model = makeTeslaClimateModel(() => setpoint);
    setpoint = 22.5; // read at send time, not at model creation
    model.apply(entity, "heat_cool");
    expect(setTemperature).toHaveBeenCalledOnce();
    expect(setTemperature).toHaveBeenCalledWith({
      serviceData: { temperature: 22.5, hvac_mode: "heat_cool" },
    });
    expect(setHvacMode).not.toHaveBeenCalled();
  });

  it("climate: stopping is set_hvac_mode off; convergence is state equality", () => {
    const setTemperature = vi.fn();
    const setHvacMode = vi.fn();
    const entity = {
      service: { setTemperature, setHvacMode },
    } as unknown as HassEntityWithService<"climate">;
    const model = makeTeslaClimateModel(() => 21);
    model.apply(entity, "off");
    expect(setHvacMode).toHaveBeenCalledWith({
      serviceData: { hvac_mode: "off" },
    });
    expect(setTemperature).not.toHaveBeenCalled();
    expect(model.isConverged("heat_cool", "heat_cool")).toBe(true);
    expect(model.isConverged("heat_cool", "off")).toBe(false);
  });

  it("switch (defrost): turn_on / turn_off", () => {
    const turnOn = vi.fn();
    const turnOff = vi.fn();
    const entity = {
      service: { turnOn, turnOff },
    } as unknown as HassEntityWithService<"switch">;
    teslaSwitchModel.apply(entity, "on");
    teslaSwitchModel.apply(entity, "off");
    expect(turnOn).toHaveBeenCalledOnce();
    expect(turnOff).toHaveBeenCalledOnce();
  });

  it("select (seats, wheel): select_option with the chosen option", () => {
    const selectOption = vi.fn();
    const entity = {
      service: { selectOption },
    } as unknown as HassEntityWithService<"select">;
    teslaSelectModel.apply(entity, "medium");
    expect(selectOption).toHaveBeenCalledWith({
      serviceData: { option: "medium" },
    });
    expect(teslaSelectModel.isConverged("medium", "medium")).toBe(true);
  });
});

describe("teslaNumberModel (Story 12.3)", () => {
  it("converges NUMERICALLY: HA's « 80.0 » reaches the target « 80 »", () => {
    expect(teslaNumberModel.isConverged("80", "80.0")).toBe(true);
    expect(teslaNumberModel.isConverged("16", "16")).toBe(true);
    expect(teslaNumberModel.isConverged("80", "90")).toBe(false);
    expect(teslaNumberModel.isConverged("80", "unavailable")).toBe(false);
  });

  it("set_value with the value (HA coerces it), the vehicle's timeout", () => {
    const setValue = vi.fn();
    const entity = {
      service: { setValue },
    } as unknown as HassEntityWithService<"number">;
    teslaNumberModel.apply(entity, "12");
    expect(setValue).toHaveBeenCalledWith({ serviceData: { value: "12" } });
    expect(teslaNumberModel.timeoutMs).toBe(TESLA_COMMAND_TIMEOUT_MS);
  });
});

describe("teslaLockModel (Story 12.4, FR-T5) — lock ONLY", () => {
  it("apply calls lock() and NEVER unlock() or open()", () => {
    const lock = vi.fn();
    const unlock = vi.fn();
    const open = vi.fn();
    const entity = {
      service: { lock, unlock, open },
    } as unknown as HassEntityWithService<"lock">;
    teslaLockModel.apply(entity, "locked");
    expect(lock).toHaveBeenCalledOnce();
    expect(unlock).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
  });

  it("« locking » is transitional (a slow lock is not a failure), the vehicle's timeout", () => {
    expect(teslaLockModel.isTransitional?.("locking")).toBe(true);
    expect(teslaLockModel.isTransitional?.("unlocked")).toBe(false);
    expect(teslaLockModel.isConverged("locked", "locked")).toBe(true);
    expect(teslaLockModel.isConverged("locked", "unlocked")).toBe(false);
    expect(teslaLockModel.timeoutMs).toBe(TESLA_COMMAND_TIMEOUT_MS);
  });

  it("its only target is « locked » (enforced by the type)", () => {
    // @ts-expect-error — "unlocked" is not a target of this model, by construction.
    teslaLockModel.isConverged("unlocked", "unlocked");
  });
});

describe("automationModel (Story 13.3, FR-H3)", () => {
  it("converges on plain state equality, no transitional state", () => {
    expect(automationModel.isConverged("off", "off")).toBe(true);
    expect(automationModel.isConverged("off", "on")).toBe(false);
    expect(automationModel.isTransitional).toBeUndefined();
  });

  it("waits like a local domain (5 s): HA flips an automation at once", () => {
    expect(automationModel.timeoutMs).toBe(5000);
  });

  it("suspends with turn_off and resumes with turn_on — never trigger (AD-4)", () => {
    const turnOn = vi.fn();
    const turnOff = vi.fn();
    const trigger = vi.fn();
    const entity = {
      service: { turnOn, turnOff, trigger },
    } as unknown as HassEntityWithService<"automation">;
    automationModel.apply(entity, "off");
    expect(turnOff).toHaveBeenCalledTimes(1);
    expect(turnOn).not.toHaveBeenCalled();
    automationModel.apply(entity, "on");
    expect(turnOn).toHaveBeenCalledTimes(1);
    expect(trigger).not.toHaveBeenCalled();
  });
});
