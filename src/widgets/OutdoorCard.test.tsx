import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";

// Mutable mock state, per entity id (vi.hoisted for the hoisted vi.mock).
const ha = vi.hoisted(() => ({
  connectionStatus: "connected" as string,
  states: {} as Record<string, string | undefined>,
  history: {} as Record<string, { s: string; lu: number }[]>,
  useCamera: vi.fn(),
}));

vi.mock("@hakit/core", () => ({
  useEntity: (id: string) => {
    const state = ha.states[id];
    if (state === undefined) return null;
    return { state, last_changed: "2026-11-28T07:00:00Z", attributes: {} };
  },
  useHass: (selector: (s: { connectionStatus: string }) => unknown) =>
    selector({ connectionStatus: ha.connectionStatus }),
  useHistory: (id: string) => ({
    entityHistory: ha.history[id] ?? [],
    coordinates: [],
    timeline: [],
    loading: false,
  }),
  // Present so "never called" means something: the card must not touch media.
  useCamera: ha.useCamera,
}));

import { OutdoorCard } from "./OutdoorCard";

const at = (h: number, m = 0, day = 28) =>
  new Date(2026, 10, day, h, m).getTime() / 1000;

function renderCard() {
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <Routes>
        <Route path="/" element={<OutdoorCard />} />
        <Route path="/cameras" element={<p>page caméras</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

function row(label: string): HTMLElement {
  return screen.getByText(label).closest("li") as HTMLElement;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 10, 28, 14, 30));
  ha.connectionStatus = "connected";
  ha.states = {
    "camera.entree_fluide": "idle",
    "camera.jardin_fluide": "idle",
    "sensor.entree_batterie": "87",
    "sensor.jardin_batterie": "92",
    "binary_sensor.entree_personne": "off",
    "binary_sensor.jardin_personne": "off",
  };
  ha.history = {
    "binary_sensor.entree_personne": [
      { s: "off", lu: at(0, 0) },
      { s: "on", lu: at(8, 12) },
      { s: "off", lu: at(8, 13) },
    ],
  };
  ha.useCamera.mockClear();
});
afterEach(() => vi.useRealTimers());

describe("OutdoorCard (Story 4.2, UX-DR39)", () => {
  it("one row per camera, Entrée then Jardin, with its state in words and its battery", () => {
    renderCard();
    const items = screen.getAllByRole("listitem");
    expect(items.map((li) => li.textContent)).toEqual([
      expect.stringContaining("Entrée"),
      expect.stringContaining("Jardin"),
    ]);
    expect(within(row("Entrée")).getByText("Calme · 08:12")).toBeTruthy();
    expect(within(row("Jardin")).getByText("Calme")).toBeTruthy();
    expect(within(row("Entrée")).getByLabelText("Batterie 87 %")).toBeTruthy();
    expect(within(row("Jardin")).getByLabelText("Batterie 92 %")).toBeTruthy();
  });

  it("« Personne détectée » while the person sensor is on", () => {
    ha.states["binary_sensor.jardin_personne"] = "on";
    renderCard();
    expect(within(row("Jardin")).getByText("Personne détectée")).toBeTruthy();
  });

  it("an unavailable camera reads « Indisponible », in place of the state AND the battery", () => {
    ha.states["camera.entree_fluide"] = "unavailable";
    renderCard();
    const r = row("Entrée");
    expect(within(r).getByText("Indisponible")).toBeTruthy();
    expect(within(r).queryByLabelText(/Batterie/)).toBeNull();
    expect(within(r).queryByText(/Calme/)).toBeNull();
  });

  it("a missing person sensor shows the battery but never invents « Calme »", () => {
    ha.states["binary_sensor.entree_personne"] = undefined;
    renderCard();
    const r = row("Entrée");
    expect(within(r).queryByText(/Calme/)).toBeNull();
    expect(within(r).getByLabelText("Batterie 87 %")).toBeTruthy();
  });

  it("socket lost: dashed card + « Hors ligne », names and last battery kept, no passage state", () => {
    ha.connectionStatus = "disconnected";
    const { container } = renderCard();
    // The visible pill (the button's hidden name also says « Hors ligne »).
    expect(
      screen.getByText(/^Hors ligne/, { selector: "span.rounded-full" }),
    ).toBeTruthy();
    expect(container.querySelector("section")!.className).toMatch(
      /border-dashed/,
    );
    expect(within(row("Entrée")).queryByText(/Calme/)).toBeNull();
    expect(within(row("Entrée")).getByLabelText("Batterie 87 %")).toBeTruthy();
  });

  it("before any data (still connecting, nothing seen): a skeleton per row, never blank", () => {
    ha.connectionStatus = "pending";
    ha.states = {};
    const { container } = renderCard();
    expect(container.querySelectorAll("li .animate-pulse")).toHaveLength(2);
    expect(screen.getByText("Entrée")).toBeTruthy();
    // First connection, not a lost socket: no « Hors ligne », no dashed frame.
    expect(screen.queryByText(/Hors ligne/)).toBeNull();
    expect(container.querySelector("section")!.className).not.toMatch(
      /border-dashed/,
    );
  });

  it("is ONE button that opens /cameras", () => {
    renderCard();
    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(1);
    fireEvent.click(buttons[0]);
    expect(screen.getByText("page caméras")).toBeTruthy();
  });

  it("VoiceOver reads every camera's state and battery in the button's name", () => {
    ha.states["binary_sensor.jardin_personne"] = "on";
    renderCard();
    expect(
      screen.getByRole("button", {
        name: "Extérieur — Entrée : Calme · 08:12, Batterie 87 % ; Jardin : Personne détectée, Batterie 92 % — ouvrir les caméras",
      }),
    ).toBeTruthy();
  });

  it("VoiceOver name: « Indisponible » without battery, and « Hors ligne » when the socket is lost", () => {
    ha.states["camera.entree_fluide"] = "unavailable";
    const { unmount } = renderCard();
    expect(
      screen.getByRole("button", {
        name: "Extérieur — Entrée : Indisponible ; Jardin : Calme, Batterie 92 % — ouvrir les caméras",
      }),
    ).toBeTruthy();
    unmount();
    ha.states["camera.entree_fluide"] = "idle";
    ha.connectionStatus = "disconnected";
    renderCard();
    expect(
      screen.getByRole("button", {
        name: "Extérieur, Hors ligne — Entrée : Batterie 87 % ; Jardin : Batterie 92 % — ouvrir les caméras",
      }),
    ).toBeTruthy();
  });

  it("never touches camera media: no useCamera, no image, no video (battery)", () => {
    const { container } = renderCard();
    expect(ha.useCamera).not.toHaveBeenCalled();
    expect(container.querySelector("img, video")).toBeNull();
  });

  it("a passage of yesterday is not today's", () => {
    ha.history["binary_sensor.entree_personne"] = [
      { s: "on", lu: at(23, 50, 27) },
      { s: "off", lu: at(23, 51, 27) },
    ];
    renderCard();
    expect(within(row("Entrée")).getByText("Calme")).toBeTruthy();
  });
});
