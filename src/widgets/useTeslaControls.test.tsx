import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";

const P = "parking_tesla";
const CLIMATE = `climate.${P}_climatisation`;
const DEFROST = `switch.${P}_degivrage`;
const SEAT_L = `select.${P}_chauffage_du_siege_avant_gauche`;
const WHEEL = `select.${P}_volant_chauffant`;

const ha = vi.hoisted(() => ({
  connectionStatus: "connected" as string,
  states: {} as Record<string, string | undefined>,
  attrs: {} as Record<string, Record<string, unknown>>,
  // Per-entity service spies (useOptimisticControl calls entity.service.*).
  svc: {} as Record<string, Record<string, ReturnType<typeof vi.fn>>>,
  climateSvc: { setTemperature: vi.fn() },
}));

vi.mock("@hakit/core", () => ({
  useEntity: (id: string) => {
    const state = ha.states[id];
    if (state === undefined) return null;
    return {
      entity_id: id,
      state,
      last_changed: "2026-11-28T07:00:00Z",
      attributes: ha.attrs[id] ?? {},
      service: ha.svc[id],
    };
  },
  useHass: (selector: (s: { connectionStatus: string }) => unknown) =>
    selector({ connectionStatus: ha.connectionStatus }),
  useService: () => ha.climateSvc,
}));

import { useTeslaControls } from "./useTeslaControls";
import { usePendingStore } from "../state/pending";
import { TESLA_COMMAND_TIMEOUT_MS } from "../config";

const spies = () => ({
  setTemperature: vi.fn(),
  setHvacMode: vi.fn(),
  turnOn: vi.fn(),
  turnOff: vi.fn(),
  selectOption: vi.fn(),
});

beforeEach(() => {
  vi.useFakeTimers();
  usePendingStore.setState({ byId: {} });
  ha.connectionStatus = "connected";
  ha.states = {
    [CLIMATE]: "off",
    [DEFROST]: "off",
    [SEAT_L]: "off",
    [WHEEL]: "off",
  };
  ha.attrs = {
    [CLIMATE]: {
      temperature: 21,
      hvac_modes: ["off", "heat_cool"],
      min_temp: 15,
      max_temp: 28,
      target_temp_step: 0.5,
    },
    [SEAT_L]: { options: ["off", "low", "medium", "high"] },
    [WHEEL]: { options: ["off", "low", "high"] },
  };
  ha.svc = {
    [CLIMATE]: spies(),
    [DEFROST]: spies(),
    [SEAT_L]: spies(),
    [WHEEL]: spies(),
  };
  ha.climateSvc.setTemperature.mockClear();
});
afterEach(() => vi.useRealTimers());

const setup = (asleep = false, offline = false) =>
  renderHook(({ a, o }) => useTeslaControls({ asleep: a, offline: o }), {
    initialProps: { a: asleep, o: offline },
  });

describe("useTeslaControls — cabin climate (Story 12.2, AC 4)", () => {
  it("−/+ while off stays LOCAL: no service call, no wake", () => {
    const { result } = setup(true);
    act(() => result.current.climate.bump(1));
    act(() => result.current.climate.bump(1));
    expect(result.current.climate.setpoint).toBe(22);
    act(() => vi.advanceTimersByTime(5000));
    const s = ha.svc[CLIMATE];
    expect(s.setTemperature).not.toHaveBeenCalled();
    expect(s.setHvacMode).not.toHaveBeenCalled();
    expect(ha.climateSvc.setTemperature).not.toHaveBeenCalled();
  });

  it("« Lancer » sends ONE set_temperature with the local setpoint AND the mode", () => {
    const { result } = setup(true);
    act(() => result.current.climate.bump(1)); // 21.5
    act(() => result.current.climate.launch());
    const s = ha.svc[CLIMATE];
    expect(s.setTemperature).toHaveBeenCalledOnce();
    expect(s.setTemperature).toHaveBeenCalledWith({
      serviceData: { temperature: 21.5, hvac_mode: "heat_cool" },
    });
    expect(s.setHvacMode).not.toHaveBeenCalled();
    expect(result.current.climate.on).toBe(true); // optimistic
  });

  it("asleep and waiting: « Réveil de la voiture… », never a failure before the timeout", () => {
    const { result } = setup(true);
    act(() => result.current.climate.launch());
    expect(result.current.climate.status).toBe("Réveil de la voiture…");
    act(() => vi.advanceTimersByTime(TESLA_COMMAND_TIMEOUT_MS - 1));
    expect(result.current.climate.status).toBe("Réveil de la voiture…");
  });

  it("no echo within the vehicle timeout: back to off + « Voiture injoignable »", () => {
    const { result } = setup(true);
    act(() => result.current.climate.launch());
    act(() => vi.advanceTimersByTime(TESLA_COMMAND_TIMEOUT_MS + 1));
    expect(result.current.climate.status).toBe("Voiture injoignable");
    expect(result.current.climate.on).toBe(false);
  });

  it("the echo converges: running, no status", () => {
    const { result, rerender } = setup(false);
    act(() => result.current.climate.launch());
    expect(result.current.climate.status).toBe("Envoi…");
    ha.states[CLIMATE] = "heat_cool";
    rerender({ a: false, o: false });
    expect(result.current.climate.status).toBeNull();
    expect(result.current.climate.on).toBe(true);
  });

  it("running: −/+ sends the setpoint (debounced), « Arrêter » sends off", () => {
    ha.states[CLIMATE] = "heat_cool";
    const { result } = setup(false);
    act(() => result.current.climate.bump(-1));
    act(() => vi.advanceTimersByTime(600));
    expect(ha.climateSvc.setTemperature).toHaveBeenCalledWith({
      target: CLIMATE,
      serviceData: { temperature: 20.5 },
    });
    act(() => result.current.climate.stop());
    expect(ha.svc[CLIMATE].setHvacMode).toHaveBeenCalledWith({
      serviceData: { hvac_mode: "off" },
    });
  });

  it("after « Lancer », the LAUNCHED setpoint stays shown through the wake (review P1-1)", () => {
    ha.attrs[CLIMATE].temperature = 20;
    const { result, rerender } = setup(true);
    for (let i = 0; i < 6; i++) act(() => result.current.climate.bump(1)); // 23
    act(() => result.current.climate.launch());
    expect(result.current.climate.setpoint).toBe(23);
    // The mode echo can arrive before the temperature attribute.
    ha.states[CLIMATE] = "heat_cool";
    rerender({ a: false, o: false });
    expect(result.current.climate.setpoint).toBe(23);
    ha.attrs[CLIMATE].temperature = 23;
    rerender({ a: false, o: false });
    expect(result.current.climate.setpoint).toBe(23);
  });

  it("launched at HA's own setpoint: a later change from the Tesla app still shows", () => {
    const { result, rerender } = setup(false);
    act(() => result.current.climate.launch()); // 21, as HA
    ha.states[CLIMATE] = "heat_cool";
    rerender({ a: false, o: false });
    ha.attrs[CLIMATE].temperature = 24;
    rerender({ a: false, o: false });
    expect(result.current.climate.setpoint).toBe(24);
  });

  it("while a command is in flight, the climate controls are blocked: no second command (P1-2, P2-2)", () => {
    const { result } = setup(true);
    act(() => result.current.climate.launch());
    expect(result.current.climate.disabled).toBe(true);
    act(() => result.current.climate.bump(1));
    act(() => result.current.climate.stop());
    act(() => vi.advanceTimersByTime(1000));
    expect(ha.climateSvc.setTemperature).not.toHaveBeenCalled();
    expect(ha.svc[CLIMATE].setHvacMode).not.toHaveBeenCalled();
    expect(ha.svc[CLIMATE].setTemperature).toHaveBeenCalledOnce();
  });

  it("off: a setpoint changed in HA (Tesla app) replaces an old local one (P2-1)", () => {
    const { result, rerender } = setup(false);
    act(() => result.current.climate.bump(1)); // local 21.5
    ha.attrs[CLIMATE].temperature = 25;
    rerender({ a: false, o: false });
    expect(result.current.climate.setpoint).toBe(25);
  });

  it("the setpoint stays within the car's bounds", () => {
    ha.attrs[CLIMATE].temperature = 28;
    const { result } = setup(false);
    act(() => result.current.climate.bump(1));
    expect(result.current.climate.setpoint).toBe(28);
  });

  it("offline: nothing is sent, the command is disabled (AD-6)", () => {
    const { result } = setup(false, true);
    expect(result.current.climate.disabled).toBe(true);
    act(() => result.current.climate.launch());
    act(() => result.current.defrost.toggle());
    act(() => result.current.seatLeft.select("high"));
    for (const s of Object.values(ha.svc))
      for (const fn of Object.values(s)) expect(fn).not.toHaveBeenCalled();
  });
});

describe("useTeslaControls — defrost, seats, wheel (AC 7)", () => {
  it("defrost toggles through turn_on / turn_off", () => {
    const { result } = setup(false);
    act(() => result.current.defrost.toggle());
    expect(ha.svc[DEFROST].turnOn).toHaveBeenCalledOnce();
    expect(result.current.defrost.on).toBe(true);
  });

  it("seats and wheel expose HA's options and select one", () => {
    const { result } = setup(false);
    expect(result.current.seatLeft.options).toEqual([
      "off",
      "low",
      "medium",
      "high",
    ]);
    expect(result.current.steeringWheel.options).toEqual([
      "off",
      "low",
      "high",
    ]);
    act(() => result.current.seatLeft.select("medium"));
    expect(ha.svc[SEAT_L].selectOption).toHaveBeenCalledWith({
      serviceData: { option: "medium" },
    });
    expect(result.current.seatLeft.value).toBe("medium");
  });

  it("an option HA does not offer is never sent", () => {
    const { result } = setup(false);
    act(() => result.current.steeringWheel.select("medium"));
    expect(ha.svc[WHEEL].selectOption).not.toHaveBeenCalled();
  });
});
