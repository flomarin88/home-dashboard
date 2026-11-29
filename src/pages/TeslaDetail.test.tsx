import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const ha = vi.hoisted(() => ({
  connectionStatus: "connected" as string,
  states: {} as Record<string, string | undefined>,
  changed: {} as Record<string, string>,
  attrs: {} as Record<string, Record<string, unknown>>,
  // Story 12.2: the cabin commands (entity.service.* via the optimistic hook).
  svc: {
    setTemperature: vi.fn(),
    setHvacMode: vi.fn(),
    turnOn: vi.fn(),
    turnOff: vi.fn(),
    selectOption: vi.fn(),
    setValue: vi.fn(),
    lock: vi.fn(),
    unlock: vi.fn(),
    open: vi.fn(),
  },
}));

vi.mock("@hakit/core", () => ({
  useEntity: (id: string) => {
    const state = ha.states[id];
    if (state === undefined) return null;
    return {
      state,
      last_changed: ha.changed[id] ?? "2026-11-28T07:00:00Z",
      attributes: ha.attrs[id] ?? {},
      service: ha.svc,
    };
  },
  useService: () => ha.svc,
  useHass: (selector: (s: { connectionStatus: string }) => unknown) =>
    selector({ connectionStatus: ha.connectionStatus }),
}));

import { TeslaDetail, TeslaDetailContent } from "./TeslaDetail";
import { usePendingStore } from "../state/pending";
import { fireEvent, act } from "@testing-library/react";

const P = "parking_tesla";
const S = (r: string) => `sensor.${P}_${r}`;
const B = (r: string) => `binary_sensor.${P}_${r}`;

function full(): Record<string, string> {
  const s: Record<string, string> = {
    [S("niveau_de_batterie")]: "70",
    [S("autonomie_de_batterie")]: "346.68",
    [S("en_charge")]: "charging",
    [S("temps_avant_la_charge_complete")]: "2026-11-29T05:10:00Z",
    [`number.${P}_limite_de_recharge`]: "80",
    [`number.${P}_courant_de_recharge`]: "16",
    [`switch.${P}_recharge`]: "on",
    [S("puissance_du_chargeur")]: "7.2",
    [S("vitesse_de_charge")]: "38.4",
    [S("energie_de_charge_ajoutee")]: "12.4",
    [B("cable_de_charge")]: "on",
    [B("statut")]: "on",
    [S("temperature_interieure")]: "24.9",
    [S("temperature_exterieure")]: "8",
    [`climate.${P}_climatisation`]: "off",
    [`switch.${P}_degivrage`]: "off",
    [`select.${P}_chauffage_du_siege_avant_gauche`]: "low",
    [`select.${P}_siege_chauffant_avant_droit`]: "high",
    [`select.${P}_volant_chauffant`]: "off",
    [`lock.${P}_verrou`]: "locked",
    [`switch.${P}_mode_sentinelle`]: "on",
    [`cover.${P}_coffre`]: "closed",
    [`cover.${P}_coffre_avant`]: "closed",
    [`cover.${P}_trappe_de_charge`]: "open",
    [`device_tracker.${P}_emplacement`]: "home",
  };
  for (const side of ["avant", "arriere"])
    for (const who of ["conducteur", "passager"]) {
      s[B(`portiere_${side}_${who}`)] = "off";
      s[B(`vitre_${side}_${who}`)] = "off";
    }
  return s;
}

const page = () =>
  render(
    <MemoryRouter>
      <TeslaDetailContent />
    </MemoryRouter>,
  );

function card(title: string): HTMLElement {
  return screen.getByRole("heading", { name: title }).closest("section")!;
}

function row(title: string, label: string): string {
  const l = within(card(title)).getByText(label);
  return l.nextElementSibling?.textContent ?? "";
}

beforeEach(() => {
  ha.connectionStatus = "connected";
  ha.states = full();
  ha.changed = {};
  ha.attrs = {
    [`climate.${P}_climatisation`]: {
      temperature: 21,
      hvac_modes: ["off", "heat_cool"],
    },
    [`select.${P}_chauffage_du_siege_avant_gauche`]: {
      options: ["off", "low", "medium", "high"],
    },
    [`select.${P}_siege_chauffant_avant_droit`]: {
      options: ["off", "low", "medium", "high"],
    },
    [`select.${P}_volant_chauffant`]: { options: ["off", "low", "high"] },
    [`number.${P}_limite_de_recharge`]: { min: 50, max: 100 },
    [`number.${P}_courant_de_recharge`]: { min: 0, max: 32 },
  };
  usePendingStore.setState({ byId: {} });
  for (const fn of Object.values(ha.svc)) fn.mockClear();
});

describe("TeslaDetail (Story 12.1, UX-DR33) — read-only", () => {
  it("Recharge: level, km, state, limit, end, power + rate, last session, cable", () => {
    page();
    const c = card("Recharge");
    expect(c.textContent).toContain("70 %");
    expect(c.textContent).toContain("347 km");
    expect(within(c).getByText("En charge")).toBeTruthy();
    // 12.3: the limit reads on the « Limite de charge » command label.
    expect(row("Recharge", "Limite de charge")).toBe("80 %");
    expect(row("Recharge", "Pleine à")).toBe("06:10");
    expect(row("Recharge", "Puissance")).toBe("7.2 kW · +38 km/h");
    // Same kWh format as the electricity widgets (`formatKwh`, fr-FR).
    expect(row("Recharge", "Dernière charge")).toBe("12,4 kWh");
    expect(row("Recharge", "Câble")).toBe("Branché");
  });

  it("Habitacle: temperatures and every heater in words", () => {
    page();
    expect(card("Habitacle").textContent).toContain("24.9°");
    expect(card("Habitacle").textContent).toContain("8.0°");
    expect(row("Habitacle", "Climatisation")).toBe("Arrêtée");
    expect(row("Habitacle", "Dégivrage")).toBe("Arrêté");
    expect(row("Habitacle", "Siège gauche")).toBe("Doux");
    expect(row("Habitacle", "Siège droit")).toBe("Fort");
    expect(row("Habitacle", "Volant")).toBe("Arrêt");
  });

  it("État: lock, sentry, doors, windows, trunks, charge port, location", () => {
    ha.states[B("portiere_arriere_passager")] = "on";
    page();
    expect(row("État", "Verrou")).toBe("Verrouillée");
    expect(row("État", "Sentinelle")).toBe("Active");
    expect(row("État", "Portières")).toBe("Arrière droite");
    expect(row("État", "Vitres")).toBe("Toutes fermées");
    expect(row("État", "Coffre")).toBe("Fermé");
    expect(row("État", "Trappe de charge")).toBe("Ouvert");
    expect(row("État", "Emplacement")).toBe("À la maison");
  });

  it("État, locked: no gesture at all (12.4)", () => {
    page();
    expect(within(card("État")).queryAllByRole("button")).toHaveLength(0);
  });

  it("État, unlocked: the ONLY gesture is « Verrouiller », which locks (FR-T5)", () => {
    ha.states[`lock.${P}_verrou`] = "unlocked";
    page();
    const buttons = within(card("État")).getAllByRole("button");
    expect(buttons.map((b) => b.textContent)).toEqual(["Verrouiller"]);
    fireEvent.click(buttons[0]);
    expect(ha.svc.lock).toHaveBeenCalledOnce();
    expect(ha.svc.unlock).not.toHaveBeenCalled();
    expect(ha.svc.open).not.toHaveBeenCalled();
  });

  it("État, unlocked with a door open: the warning reads above the button (D2)", () => {
    ha.states[`lock.${P}_verrou`] = "unlocked";
    ha.states[B("portiere_avant_conducteur")] = "on";
    page();
    expect(
      within(card("État")).getByText(
        "Une portière est ouverte : la voiture peut refuser",
      ),
    ).toBeTruthy();
    expect(
      within(card("État")).getByRole("button", { name: "Verrouiller" }),
    ).toBeTruthy();
  });

  it("État, tap: « Verrouillée » at once, the button stays (disabled) while waiting (review 12.4)", () => {
    ha.states[`lock.${P}_verrou`] = "unlocked";
    ha.states[B("statut")] = "off";
    page();
    fireEvent.click(
      within(card("État")).getByRole("button", { name: "Verrouiller" }),
    );
    expect(row("État", "Verrou")).toBe("Verrouillée");
    expect(
      within(card("État")).getByRole("button", { name: "Verrouiller" }),
    ).toBeDisabled();
    expect(within(card("État")).getByRole("status").textContent).toBe(
      "Réveil de la voiture…",
    );
  });

  it("État, lock state « open »: the warning reads even with the doors shut (P2-5)", () => {
    ha.states[`lock.${P}_verrou`] = "open";
    page();
    expect(
      within(card("État")).getByText(
        "Une portière est ouverte : la voiture peut refuser",
      ),
    ).toBeTruthy();
  });

  it("État, jammed: « Verrou bloqué » in words, no gesture", () => {
    ha.states[`lock.${P}_verrou`] = "jammed";
    page();
    expect(row("État", "Verrou")).toBe("Verrou bloqué");
    expect(within(card("État")).queryAllByRole("button")).toHaveLength(0);
  });

  it("Recharge (12.3): the 80 / 100 % tiers, one tap = one command", () => {
    page();
    const tiers = within(card("Recharge")).getByRole("group", {
      name: "Limite de charge",
    });
    const buttons = within(tiers).getAllByRole("button");
    expect(buttons.map((b) => b.textContent)).toEqual(["80 %", "100 %"]);
    expect(buttons[0].getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(buttons[1]);
    expect(ha.svc.setValue).toHaveBeenCalledOnce();
    expect(ha.svc.setValue).toHaveBeenCalledWith({
      serviceData: { value: "100" },
    });
  });

  it("Recharge: the current, −/+ local, one command after the last tap", () => {
    vi.useFakeTimers();
    page();
    const c = card("Recharge");
    // The value reads once, between −/+ (12.3 review P2-8).
    expect(within(c).getByText("16 A")).toBeTruthy();
    // At 16 A, « + » is already at the maximum.
    expect(
      within(c).getByRole("button", { name: "Monter l'ampérage" }),
    ).toBeDisabled();
    fireEvent.click(
      within(c).getByRole("button", { name: "Baisser l'ampérage" }),
    );
    fireEvent.click(
      within(c).getByRole("button", { name: "Baisser l'ampérage" }),
    );
    expect(ha.svc.setValue).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1500));
    expect(ha.svc.setValue).toHaveBeenCalledOnce();
    expect(ha.svc.setValue).toHaveBeenCalledWith({
      serviceData: { value: "14" },
    });
    vi.useRealTimers();
  });

  it("Recharge: « Arrêter la charge » while charging", () => {
    page();
    fireEvent.click(
      within(card("Recharge")).getByRole("button", {
        name: "Arrêter la charge",
      }),
    );
    expect(ha.svc.turnOff).toHaveBeenCalledOnce();
  });

  it("Recharge: unplugged → no charge button, the sentence instead", () => {
    ha.states[S("en_charge")] = "disconnected";
    ha.states[B("cable_de_charge")] = "off";
    page();
    const c = card("Recharge");
    expect(within(c).queryByRole("button", { name: /la charge$/ })).toBeNull();
    expect(
      within(c).getByText("Branchez la voiture pour charger"),
    ).toBeTruthy();
  });

  it("Recharge: complete → no charge button (it would do nothing)", () => {
    ha.states[S("en_charge")] = "complete";
    page();
    expect(
      within(card("Recharge")).queryByRole("button", { name: /la charge$/ }),
    ).toBeNull();
  });

  it("Habitacle (12.2): −/+ while off is local, « Lancer » sends ONE command", () => {
    page();
    const c = card("Habitacle");
    fireEvent.click(
      within(c).getByRole("button", { name: "Monter la consigne" }),
    );
    expect(ha.svc.setTemperature).not.toHaveBeenCalled();
    fireEvent.click(
      within(c).getByRole("button", { name: "Lancer la clim à 21.5°" }),
    );
    expect(ha.svc.setTemperature).toHaveBeenCalledOnce();
    expect(ha.svc.setTemperature).toHaveBeenCalledWith({
      serviceData: { temperature: 21.5, hvac_mode: "heat_cool" },
    });
    expect(
      within(c).getByRole("button", { name: "Arrêter la clim" }),
    ).toBeTruthy();
  });

  it("Habitacle: waking reads « Réveil de la voiture… » on the command", () => {
    ha.states[B("statut")] = "off";
    page();
    fireEvent.click(
      within(card("Habitacle")).getByRole("button", {
        name: /^Lancer la clim/,
      }),
    );
    expect(row("Habitacle", "Climatisation")).toBe("Réveil de la voiture…");
  });

  it("Habitacle: defrost toggles, seats and wheel show their levels in words", () => {
    page();
    const c = card("Habitacle");
    fireEvent.click(within(c).getByRole("button", { name: /^Dégivrage/ }));
    expect(ha.svc.turnOn).toHaveBeenCalledOnce();
    const seat = within(c).getAllByRole("button", { name: "Doux" })[0];
    expect(seat.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(within(c).getAllByRole("button", { name: "Moyen" })[0]);
    expect(ha.svc.selectOption).toHaveBeenCalledWith({
      serviceData: { option: "medium" },
    });
    // The wheel offers no « Moyen » (HA's options: off, low, high).
    expect(within(c).getAllByRole("button", { name: "Moyen" })).toHaveLength(2);
  });

  it("offline: every cabin and charge command is disabled", () => {
    ha.states[S("niveau_de_batterie")] = "unavailable";
    page();
    for (const title of ["Habitacle", "Recharge"])
      for (const b of within(card(title)).getAllByRole("button"))
        expect(b).toBeDisabled();
  });

  it("charge end unavailable → « — », and never « Hors ligne »", () => {
    ha.states[S("en_charge")] = "disconnected";
    ha.states[S("temps_avant_la_charge_complete")] = "unavailable";
    page();
    expect(row("Recharge", "Pleine à")).toBe("—");
    expect(row("Recharge", "Puissance")).toBe("—");
    expect(screen.queryByText(/Hors ligne/)).toBeNull();
  });

  it("header: freshness and location in words (asleep variant)", () => {
    ha.states[B("statut")] = "off";
    ha.changed[B("statut")] = "2026-11-28T21:42:00Z";
    page();
    expect(
      screen.getByText("Endormie · depuis 22:42 · à la maison"),
    ).toBeTruthy();
  });

  it("only the hero turns the page « Hors ligne », and the location stays beside it", () => {
    ha.states[S("niveau_de_batterie")] = "unavailable";
    page();
    expect(screen.getByText(/^Hors ligne/)).toBeTruthy();
    expect(screen.getByText("à la maison")).toBeTruthy();
  });

  it("never prints coordinates, even when the tracker carries them", () => {
    ha.attrs[`device_tracker.${P}_emplacement`] = {
      latitude: 48.8566123,
      longitude: 2.3522456,
    };
    const { container } = page();
    expect(container.textContent).not.toMatch(/48\.85|2\.352/);
  });

  it("unknown fields read « — »", () => {
    ha.states = { [S("niveau_de_batterie")]: "70" };
    page();
    expect(row("État", "Verrou")).toBe("—");
    expect(row("État", "Portières")).toBe("—");
    expect(row("Habitacle", "Siège gauche")).toBe("—");
    expect(row("État", "Emplacement")).toBe("—");
  });
});

describe("TeslaDetail guard", () => {
  it("without HA configured: « Tesla non configurée » and the header", () => {
    render(
      <MemoryRouter>
        <TeslaDetail />
      </MemoryRouter>,
    );
    expect(screen.getByText("Tesla non configurée.")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Tesla" })).toBeTruthy();
  });
});
