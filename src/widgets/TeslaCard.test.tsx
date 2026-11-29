import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";

// Per-entity mock state (vi.hoisted for the hoisted vi.mock). A missing key =
// HA does not know the entity.
const ha = vi.hoisted(() => ({
  connectionStatus: "connected" as string,
  states: {} as Record<string, string | undefined>,
  changed: {} as Record<string, string>,
  attrs: {} as Record<string, Record<string, unknown>>,
  // Story 12.2: the climate commands (entity.service.* via the optimistic hook).
  climate: {
    setTemperature: vi.fn(),
    setHvacMode: vi.fn(),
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
      service: ha.climate,
    };
  },
  useService: () => ha.climate,
  useHass: (selector: (s: { connectionStatus: string }) => unknown) =>
    selector({ connectionStatus: ha.connectionStatus }),
}));

import { TeslaCard } from "./TeslaCard";
import { usePendingStore } from "../state/pending";

const P = "parking_tesla";
const S = (role: string) => `sensor.${P}_${role}`;
const B = (role: string) => `binary_sensor.${P}_${role}`;

function normal(): Record<string, string> {
  const s: Record<string, string> = {
    [S("niveau_de_batterie")]: "70",
    [S("autonomie_de_batterie")]: "346.68488448",
    [S("en_charge")]: "disconnected",
    [S("temps_avant_la_charge_complete")]: "unavailable",
    [`number.${P}_limite_de_recharge`]: "80",
    [S("puissance_du_chargeur")]: "0",
    [B("statut")]: "on",
    [S("temperature_interieure")]: "24.9",
    [S("temperature_exterieure")]: "8",
    [`climate.${P}_climatisation`]: "off",
    [`lock.${P}_verrou`]: "locked",
    [`cover.${P}_coffre`]: "closed",
    [`cover.${P}_coffre_avant`]: "closed",
  };
  for (const side of ["avant", "arriere"])
    for (const who of ["conducteur", "passager"]) {
      s[B(`portiere_${side}_${who}`)] = "off";
      s[B(`vitre_${side}_${who}`)] = "off";
    }
  return s;
}

function renderCard(narrow = false) {
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <Routes>
        <Route path="/" element={<TeslaCard narrow={narrow} />} />
        <Route path="/tesla" element={<p>page tesla</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

const card = () => screen.getByTestId("tesla-card");

beforeEach(() => {
  usePendingStore.setState({ byId: {} });
  ha.climate.setTemperature.mockClear();
  ha.climate.setHvacMode.mockClear();
  ha.connectionStatus = "connected";
  ha.states = normal();
  ha.changed = {};
  ha.attrs = {};
});

describe("TeslaCard (Story 12.1, UX-DR38) — read-only", () => {
  it("level, whole km, charging state in words, limit, cabin, « En ligne »", () => {
    renderCard();
    expect(card().textContent).toContain("70 %");
    expect(card().textContent).toContain("347 km");
    expect(card().textContent).not.toContain("346.6");
    expect(screen.getByText("Débranchée")).toBeTruthy();
    expect(screen.getByText("Limite 80 %")).toBeTruthy();
    // 12.2 (D1): the cabin line became the climate row, « Dedans N° »; the
    // outside temperature is on /tesla only.
    expect(screen.getByText("Dedans 24.9°")).toBeTruthy();
    expect(card().textContent).not.toContain("ext.");
    expect(screen.getByText("En ligne")).toBeTruthy();
  });

  it("charging: « En charge », « Pleine à HH:MM · lim. N % » and the power", () => {
    ha.states[S("en_charge")] = "charging";
    ha.states[S("temps_avant_la_charge_complete")] = "2026-11-29T05:10:00Z";
    ha.states[S("puissance_du_chargeur")] = "7.2";
    renderCard();
    expect(screen.getByText("En charge")).toBeTruthy();
    expect(screen.getByText("Pleine à 06:10 · lim. 80 %")).toBeTruthy();
    expect(screen.getByText("7.2 kW")).toBeTruthy();
  });

  it("the level bar and the limit marker sit at their percentages", () => {
    renderCard();
    expect((screen.getByTestId("tesla-level") as HTMLElement).style.width).toBe(
      "70%",
    );
    expect((screen.getByTestId("tesla-limit") as HTMLElement).style.left).toBe(
      "80%",
    );
  });

  it("no alert when everything is shut; « Portière ouverte +1 » when not", () => {
    const { unmount } = renderCard();
    expect(screen.queryByTestId("tesla-alert")).toBeNull();
    unmount();
    ha.states[B("portiere_avant_passager")] = "on";
    ha.states[`cover.${P}_coffre`] = "open";
    renderCard();
    expect(screen.getByTestId("tesla-alert").textContent).toBe(
      "Portière ouverte +1",
    );
  });

  it("an unavailable door sensor raises no alert", () => {
    ha.states[B("portiere_avant_passager")] = "unavailable";
    ha.states[`lock.${P}_verrou`] = "unknown";
    renderCard();
    expect(screen.queryByTestId("tesla-alert")).toBeNull();
  });

  it("asleep: values kept and dated, no « Hors ligne », no dashed border (AD-19a)", () => {
    ha.states[B("statut")] = "off";
    ha.changed[B("statut")] = "2026-11-28T21:42:00Z";
    renderCard();
    expect(screen.getByText("Endormie · depuis 22:42")).toBeTruthy();
    expect(card().textContent).toContain("70 %");
    expect(screen.queryByText(/Hors ligne/)).toBeNull();
    expect(card().querySelector("section")!.className).not.toMatch(
      /border-dashed/,
    );
  });

  it("a field without object (charge end unavailable) never turns it « Hors ligne »", () => {
    renderCard();
    expect(screen.queryByText(/Hors ligne/)).toBeNull();
  });

  it("socket lost: last level + « Hors ligne », dashed", () => {
    ha.connectionStatus = "disconnected";
    renderCard();
    expect(card().textContent).toContain("70 %");
    expect(screen.getByText(/^Hors ligne/)).toBeTruthy();
    expect(card().querySelector("section")!.className).toMatch(/border-dashed/);
  });

  it("hero unavailable while connected → « Hors ligne »", () => {
    ha.states[S("niveau_de_batterie")] = "unavailable";
    renderCard();
    expect(screen.getByText(/^Hors ligne/)).toBeTruthy();
  });

  it("first connection (pending, nothing seen): a skeleton, no « Hors ligne »", () => {
    ha.connectionStatus = "pending";
    ha.states = {};
    const { container } = renderCard();
    expect(container.querySelector(".animate-pulse")).not.toBeNull();
    expect(screen.queryByText(/Hors ligne/)).toBeNull();
  });

  it("ONE navigation button opens /tesla; the climate controls are its siblings (12.2)", () => {
    renderCard();
    const nav = screen.getByRole("button", { name: /ouvrir la page Tesla$/ });
    // − / + / Lancer: never inside the navigation button.
    expect(nav.querySelectorAll("button")).toHaveLength(0);
    expect(
      screen.getAllByRole("button").map((b) => b.getAttribute("aria-label")),
    ).toEqual([
      nav.getAttribute("aria-label"),
      "Baisser la consigne",
      "Monter la consigne",
      "Lancer la clim à 21°",
    ]);
    fireEvent.click(nav);
    expect(screen.getByText("page tesla")).toBeTruthy();
  });

  it("the climate controls never navigate, and −/+ while off sends nothing", () => {
    renderCard();
    fireEvent.click(screen.getByRole("button", { name: "Monter la consigne" }));
    expect(screen.getByText("21.5°")).toBeTruthy();
    expect(screen.queryByText("page tesla")).toBeNull();
    expect(ha.climate.setTemperature).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", { name: "Lancer la clim à 21.5°" }),
    );
    expect(ha.climate.setTemperature).toHaveBeenCalledOnce();
    expect(ha.climate.setTemperature).toHaveBeenCalledWith({
      serviceData: { temperature: 21.5, hvac_mode: "heat_cool" },
    });
    expect(screen.queryByText("page tesla")).toBeNull();
  });

  it("asleep: launching reads « Réveil de la voiture… », and « Arrêter » appears", () => {
    ha.states[B("statut")] = "off";
    renderCard();
    fireEvent.click(
      screen.getByRole("button", { name: "Lancer la clim à 21°" }),
    );
    expect(screen.getByText("Réveil de la voiture…")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Arrêter la clim" }),
    ).toBeTruthy();
  });

  it("offline: the climate controls are disabled", () => {
    ha.connectionStatus = "disconnected";
    renderCard();
    for (const name of [
      "Baisser la consigne",
      "Monter la consigne",
      "Lancer la clim à 21°",
    ])
      expect(screen.getByRole("button", { name })).toBeDisabled();
  });

  it("VoiceOver reads the whole card", () => {
    ha.states[S("en_charge")] = "charging";
    ha.states[S("temps_avant_la_charge_complete")] = "2026-11-29T05:10:00Z";
    ha.states[B("portiere_avant_passager")] = "on";
    renderCard();
    expect(
      screen.getByRole("button", {
        name: "Tesla — 70 %, 347 km, En charge, pleine à 06:10, limite 80 % ; habitacle 24.9° ; Portière ouverte ; En ligne — ouvrir la page Tesla",
      }),
    ).toBeTruthy();
  });

  it("VoiceOver, asleep and offline variants", () => {
    ha.states[B("statut")] = "off";
    ha.changed[B("statut")] = "2026-11-28T21:42:00Z";
    const { unmount } = renderCard();
    expect(
      screen.getByRole("button", {
        name: "Tesla — 70 %, 347 km, Débranchée, limite 80 % ; habitacle 24.9° ; Endormie · depuis 22:42 — ouvrir la page Tesla",
      }),
    ).toBeTruthy();
    unmount();
    ha.connectionStatus = "disconnected";
    renderCard();
    expect(
      screen.getByRole("button", {
        name: /; Hors ligne — ouvrir la page Tesla$/,
      }),
    ).toBeTruthy();
  });
});

describe("TeslaCard narrow (Story 13.3, D1 — the 292px right column)", () => {
  it("splits the climate: status and −/+ on one line, « Lancer la clim à 21° » spelled out across the card", () => {
    renderCard(true);
    const launch = screen.getByRole("button", { name: "Lancer la clim à 21°" });
    expect(launch.textContent).toBe("Lancer la clim à 21°");
    expect(launch.className).toContain("w-full");
    // The −/+ sit in the status line, not beside the launch button.
    const status = screen.getByRole("status");
    expect(status.parentElement).toBe(
      screen.getByRole("button", { name: "Baisser la consigne" }).parentElement,
    );
    expect(launch.parentElement).not.toBe(status.parentElement);
    expect(status.className).not.toContain("truncate");
    fireEvent.click(launch);
    expect(ha.climate.setTemperature).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["no_power", "Sans courant"],
    ["starting", "Démarrage"],
    ["complete", "Chargée"],
  ])("shortens the charging state %s to « %s »", (state, label) => {
    ha.states[S("en_charge")] = state;
    renderCard(true);
    expect(card().textContent).toContain(label);
  });

  it("no plug beside « Sans courant » (4px short for the km), the plug kept elsewhere", () => {
    ha.states[S("en_charge")] = "no_power";
    renderCard(true);
    const label = screen.getByText("Sans courant");
    expect(label.querySelector("svg")).toBeNull();
  });

  it("« Endormie » without its time beside the alert; the full freshness stays wide", () => {
    ha.states[B("statut")] = "off";
    ha.changed[B("statut")] = "2026-11-28T21:42:00Z";
    renderCard(true);
    expect(screen.getByText("Endormie")).toBeTruthy();
    expect(screen.queryByText(/depuis/)).toBeNull();
  });

  it("socket lost: the compact offline pill (its full words for VoiceOver)", () => {
    ha.connectionStatus = "disconnected";
    renderCard(true);
    expect(card().querySelector(".sr-only")?.textContent).toMatch(
      /^Hors ligne/,
    );
  });

  it("VoiceOver still reads the full charging words (spokenTesla)", () => {
    ha.states[S("en_charge")] = "no_power";
    renderCard(true);
    expect(
      screen.getByRole("button", { name: /Branchée · pas de courant/ }),
    ).toBeTruthy();
  });
});
