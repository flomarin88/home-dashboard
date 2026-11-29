import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";

const P = "parking_tesla";
const CLIMATE = `climate.${P}_climatisation`;
const DEFROST = `switch.${P}_degivrage`;
const SEAT_L = `select.${P}_chauffage_du_siege_avant_gauche`;
const WHEEL = `select.${P}_volant_chauffant`;
const LIMIT = `number.${P}_limite_de_recharge`;
const CURRENT = `number.${P}_courant_de_recharge`;
const CHARGE = `switch.${P}_recharge`;
const LOCK = `lock.${P}_verrou`;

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
  setValue: vi.fn(),
  lock: vi.fn(),
  unlock: vi.fn(),
  open: vi.fn(),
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
    [LIMIT]: "80",
    [CURRENT]: "16",
    [CHARGE]: "off",
    [LOCK]: "unlocked",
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
    [LIMIT]: { min: 50, max: 100 },
    [CURRENT]: { min: 0, max: 32 },
  };
  ha.svc = {
    [CLIMATE]: spies(),
    [DEFROST]: spies(),
    [SEAT_L]: spies(),
    [WHEEL]: spies(),
    [LIMIT]: spies(),
    [CURRENT]: spies(),
    [CHARGE]: spies(),
    [LOCK]: spies(),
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

const setupCharge = (chargingState: string, cable = "on", asleep = false) =>
  renderHook(() =>
    useTeslaControls({ asleep, offline: false, chargingState, cable }),
  );

describe("useTeslaControls — charge limit (Story 12.3, D1)", () => {
  it("offers the 80 / 100 % tiers; one tap = ONE set_value", () => {
    const { result } = setupCharge("stopped");
    expect(result.current.chargeLimit.steps).toEqual([80, 100]);
    expect(result.current.chargeLimit.value).toBe(80);
    act(() => result.current.chargeLimit.select(100));
    expect(ha.svc[LIMIT].setValue).toHaveBeenCalledOnce();
    expect(ha.svc[LIMIT].setValue).toHaveBeenCalledWith({
      serviceData: { value: "100" },
    });
    expect(result.current.chargeLimit.value).toBe(100); // optimistic
  });

  it("a limit set elsewhere (85 %) reads as is, no tier is it", () => {
    ha.states[LIMIT] = "85";
    const { result } = setupCharge("stopped");
    expect(result.current.chargeLimit.value).toBe(85);
    expect(result.current.chargeLimit.steps).not.toContain(85);
  });

  it("asleep: « Réveil de la voiture… », then blocked until the echo (D4)", () => {
    const { result } = setupCharge("stopped", "on", true);
    act(() => result.current.chargeLimit.select(100));
    expect(result.current.chargeLimit.status).toBe("Réveil de la voiture…");
    expect(result.current.chargeLimit.disabled).toBe(true);
    act(() => result.current.chargeLimit.select(80));
    expect(ha.svc[LIMIT].setValue).toHaveBeenCalledOnce();
  });
});

describe("useTeslaControls — charge current (Story 12.3, Florian's addition)", () => {
  it("−/+ stay local; ONE set_value after the last tap, with the final value", () => {
    const { result } = setupCharge("charging");
    act(() => result.current.chargeCurrent.bump(-1));
    act(() => result.current.chargeCurrent.bump(-1));
    act(() => result.current.chargeCurrent.bump(-1));
    expect(result.current.chargeCurrent.value).toBe(13);
    act(() => vi.advanceTimersByTime(1499));
    expect(ha.svc[CURRENT].setValue).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(ha.svc[CURRENT].setValue).toHaveBeenCalledOnce();
    expect(ha.svc[CURRENT].setValue).toHaveBeenCalledWith({
      serviceData: { value: "13" },
    });
  });

  it("bounded to 8-16 A, even when the entity allows more", () => {
    const { result } = setupCharge("charging");
    expect(result.current.chargeCurrent.max).toBe(16);
    expect(result.current.chargeCurrent.min).toBe(8);
    act(() => result.current.chargeCurrent.bump(1));
    expect(result.current.chargeCurrent.value).toBe(16);
    for (let i = 0; i < 12; i++)
      act(() => result.current.chargeCurrent.bump(-1));
    expect(result.current.chargeCurrent.value).toBe(8);
  });

  it("back to HA's own value before the commit: nothing is sent", () => {
    const { result } = setupCharge("charging");
    act(() => result.current.chargeCurrent.bump(-1));
    act(() => result.current.chargeCurrent.bump(1));
    act(() => vi.advanceTimersByTime(2000));
    expect(ha.svc[CURRENT].setValue).not.toHaveBeenCalled();
  });

  it("a value changed in the Tesla app shows (no stale draft)", () => {
    const { result, rerender } = setupCharge("charging");
    ha.states[CURRENT] = "10";
    rerender();
    expect(result.current.chargeCurrent.value).toBe(10);
  });
});

describe("useTeslaControls — charge on / off (Story 12.3, D3)", () => {
  it("charging → stop sends turn_off; paused → start sends turn_on", () => {
    // A consistent car: the switch is on while it charges, off when paused.
    ha.states[CHARGE] = "on";
    const { result } = setupCharge("charging");
    expect(result.current.charge.action).toBe("stop");
    act(() => result.current.charge.run());
    expect(ha.svc[CHARGE].turnOff).toHaveBeenCalledOnce();
    ha.states[CHARGE] = "off";
    const paused = setupCharge("stopped");
    expect(paused.result.current.charge.action).toBe("start");
    act(() => paused.result.current.charge.run());
    expect(ha.svc[CHARGE].turnOn).toHaveBeenCalledOnce();
  });

  it("unplugged: no gesture, the sentence, and run() sends nothing", () => {
    const { result } = setupCharge("disconnected", "off");
    expect(result.current.charge.action).toBeNull();
    expect(result.current.charge.reason).toBe(
      "Branchez la voiture pour charger",
    );
    act(() => result.current.charge.run());
    expect(ha.svc[CHARGE].turnOn).not.toHaveBeenCalled();
    expect(ha.svc[CHARGE].turnOff).not.toHaveBeenCalled();
  });

  it("offline: every charge gesture is disabled", () => {
    const { result } = renderHook(() =>
      useTeslaControls({
        asleep: false,
        offline: true,
        chargingState: "charging",
        cable: "on",
      }),
    );
    expect(result.current.charge.disabled).toBe(true);
    expect(result.current.chargeLimit.disabled).toBe(true);
    expect(result.current.chargeCurrent.disabled).toBe(true);
    act(() => result.current.charge.run());
    act(() => result.current.chargeLimit.select(100));
    act(() => result.current.chargeCurrent.bump(-1));
    act(() => vi.advanceTimersByTime(2000));
    expect(ha.svc[CHARGE].turnOff).not.toHaveBeenCalled();
    expect(ha.svc[LIMIT].setValue).not.toHaveBeenCalled();
    expect(ha.svc[CURRENT].setValue).not.toHaveBeenCalled();
  });
});

describe("useTeslaControls — charge, review fixes (Story 12.3)", () => {
  it("after a successful stop, the switch says off while the sensor still says charging: no live « Arrêter » (P1-1)", () => {
    ha.states[CHARGE] = "off"; // the switch echoed, the sensor not yet
    const { result } = setupCharge("charging");
    expect(result.current.charge.disabled).toBe(true);
    expect(result.current.charge.status).toBe("Arrêt demandé");
    act(() => result.current.charge.run());
    expect(ha.svc[CHARGE].turnOff).not.toHaveBeenCalled();
  });

  it("after a successful start (switch on, sensor still paused): « Charge demandée », blocked", () => {
    ha.states[CHARGE] = "on";
    const { result } = setupCharge("stopped");
    expect(result.current.charge.disabled).toBe(true);
    expect(result.current.charge.status).toBe("Charge demandée");
  });

  it("while ANY charge command waits, all three charge controls are blocked (P1-2, AC 5)", () => {
    const { result } = setupCharge("charging", "on", true);
    act(() => result.current.chargeLimit.select(100));
    expect(result.current.charge.disabled).toBe(true);
    expect(result.current.chargeCurrent.disabled).toBe(true);
    act(() => result.current.charge.run());
    act(() => result.current.chargeCurrent.bump(-1));
    act(() => vi.advanceTimersByTime(2000));
    expect(ha.svc[CHARGE].turnOff).not.toHaveBeenCalled();
    expect(ha.svc[CURRENT].setValue).not.toHaveBeenCalled();
  });

  it("a Tesla-app change DURING the draft wins: draft dropped, nothing sent (P2-2)", () => {
    const { result, rerender } = setupCharge("charging");
    act(() => result.current.chargeCurrent.bump(-1)); // draft 15
    ha.states[CURRENT] = "10";
    rerender();
    expect(result.current.chargeCurrent.value).toBe(10);
    act(() => vi.advanceTimersByTime(2000));
    expect(ha.svc[CURRENT].setValue).not.toHaveBeenCalled();
  });

  it("going offline during the draft: the commit does not leave (P2-4)", () => {
    const { result, rerender } = renderHook(
      ({ o }) =>
        useTeslaControls({
          asleep: false,
          offline: o,
          chargingState: "charging",
          cable: "on",
        }),
      { initialProps: { o: false } },
    );
    act(() => result.current.chargeCurrent.bump(-1));
    rerender({ o: true });
    act(() => vi.advanceTimersByTime(2000));
    expect(ha.svc[CURRENT].setValue).not.toHaveBeenCalled();
  });

  it("leaving the page during the draft still sends the chosen value (P2-3)", () => {
    const { result, unmount } = setupCharge("charging");
    act(() => result.current.chargeCurrent.bump(-1));
    unmount();
    expect(ha.svc[CURRENT].setValue).toHaveBeenCalledWith({
      serviceData: { value: "15" },
    });
  });

  it("the entity's own bounds win: tiers above its max and amps above its max are not offered (P2-6)", () => {
    ha.attrs[LIMIT] = { min: 50, max: 90 };
    ha.attrs[CURRENT] = { min: 0, max: 13 };
    ha.states[CURRENT] = "13";
    const { result } = setupCharge("charging");
    expect(result.current.chargeLimit.steps).toEqual([80]);
    expect(result.current.chargeCurrent.max).toBe(13);
    act(() => result.current.chargeCurrent.bump(1));
    expect(result.current.chargeCurrent.value).toBe(13);
  });

  it("a float echo (« 15.0 ») converges the current command", () => {
    const { result, rerender } = setupCharge("charging");
    act(() => result.current.chargeCurrent.bump(-1));
    act(() => vi.advanceTimersByTime(1500));
    expect(result.current.chargeCurrent.status).toBe("Envoi…");
    ha.states[CURRENT] = "15.0";
    rerender();
    expect(result.current.chargeCurrent.status).toBeNull();
    expect(result.current.chargeCurrent.value).toBe(15);
  });
});

describe("useTeslaControls — lock ONLY (Story 12.4, FR-T5)", () => {
  it("unlocked: « Verrouiller » sends lock(), never unlock() or open()", () => {
    const { result } = setup(false);
    expect(result.current.lock.canLock).toBe(true);
    act(() => result.current.lock.run());
    expect(ha.svc[LOCK].lock).toHaveBeenCalledOnce();
    expect(ha.svc[LOCK].unlock).not.toHaveBeenCalled();
    expect(ha.svc[LOCK].open).not.toHaveBeenCalled();
    expect(result.current.lock.canLock).toBe(false); // optimistic: locked
  });

  it("locked: no gesture, run() sends nothing", () => {
    ha.states[LOCK] = "locked";
    const { result } = setup(false);
    expect(result.current.lock.canLock).toBe(false);
    act(() => result.current.lock.run());
    for (const fn of Object.values(ha.svc[LOCK]))
      expect(fn).not.toHaveBeenCalled();
  });

  it("asleep: « Réveil de la voiture… », blocked while waiting; « Voiture injoignable » after", () => {
    const { result } = setup(true);
    act(() => result.current.lock.run());
    expect(result.current.lock.status).toBe("Réveil de la voiture…");
    expect(result.current.lock.disabled).toBe(true);
    act(() => vi.advanceTimersByTime(TESLA_COMMAND_TIMEOUT_MS + 1));
    expect(result.current.lock.status).toBe("Voiture injoignable");
    expect(result.current.lock.canLock).toBe(true); // back to unlocked
  });

  it("« locking » is not a failure: it stays in flight past the timeout", () => {
    const { result, rerender } = setup(false);
    act(() => result.current.lock.run());
    ha.states[LOCK] = "locking";
    rerender({ a: false, o: false });
    act(() => vi.advanceTimersByTime(TESLA_COMMAND_TIMEOUT_MS + 1));
    expect(result.current.lock.status).not.toBe("Voiture injoignable");
    expect(result.current.lock.note).toBe("Verrouillage…");
  });

  it("offline: nothing is sent", () => {
    const { result } = setup(false, true);
    expect(result.current.lock.disabled).toBe(true);
    act(() => result.current.lock.run());
    expect(ha.svc[LOCK].lock).not.toHaveBeenCalled();
  });
});
