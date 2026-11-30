import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
  act,
} from "@testing-library/react";
import type { EntityEntry } from "../entities";
import { usePendingStore } from "../state/pending";
import { LightCard } from "./LightCard";

const hass = vi.hoisted(() => ({
  state: "on" as string,
  brightness: 191 as number | null, // 75% of 255
  colorTempK: 3000 as number | null,
  modes: ["color_temp"] as string[],
  connectionStatus: "connected" as string,
  turnOn: vi.fn(),
  turnOff: vi.fn(),
}));

vi.mock("@hakit/core", () => ({
  useEntity: () => ({
    state: hass.state,
    last_changed: "2026-07-20T10:00:00Z",
    attributes:
      hass.state === "on"
        ? {
            brightness: hass.brightness,
            color_temp_kelvin: hass.colorTempK,
            min_color_temp_kelvin: 2900,
            max_color_temp_kelvin: 7000,
            supported_color_modes: hass.modes,
          }
        : { supported_color_modes: hass.modes },
    service: { turnOn: hass.turnOn, turnOff: hass.turnOff },
  }),
  useHass: (selector: (s: { connectionStatus: string }) => unknown) =>
    selector({ connectionStatus: hass.connectionStatus }),
  useService: () => ({ turnOn: hass.turnOn, turnOff: hass.turnOff }),
}));

const ENTRY: EntityEntry = {
  entityId: "light.bureau_elgato",
  room: "salon",
  domain: "light",
  service: "light.toggle",
  label: "Bureau",
  floor: "rdc",
  kid: false,
};
const KID: EntityEntry = { ...ENTRY, label: "Gaspard", kid: true };

const big = (name: RegExp) => screen.getByRole("button", { name });

describe("LightCard (Story 13.4, AC 4 — the /lumieres card, 2.3 → 2.4 logic)", () => {
  beforeEach(() => {
    usePendingStore.setState({ byId: {} });
    hass.state = "on";
    hass.brightness = 191;
    hass.colorTempK = 3000;
    hass.modes = ["color_temp"];
    hass.connectionStatus = "connected";
    hass.turnOn.mockClear();
    hass.turnOff.mockClear();
  });

  it("on: the name, « Allumée · 75 % » and a 56px « Éteindre » button", () => {
    render(<LightCard entry={ENTRY} />);
    expect(screen.getByText("Bureau")).toBeInTheDocument();
    expect(screen.getByText("Allumée · 75 %")).toBeInTheDocument();
    const b = big(/^Éteindre Bureau$/);
    expect(b.textContent).toContain("Éteindre");
    expect(b.className).toContain("min-h-[56px]");
  });

  it("the big button turns it off (lightModel, never toggle)", () => {
    render(<LightCard entry={ENTRY} />);
    fireEvent.click(big(/^Éteindre Bureau$/));
    expect(hass.turnOff).toHaveBeenCalled();
  });

  it("off: « Éteinte », « Allumer », paliers and tints disabled", () => {
    hass.state = "off";
    render(<LightCard entry={ENTRY} />);
    expect(screen.getByText("Éteinte")).toBeInTheDocument();
    const grp = within(screen.getByRole("group", { name: "Intensité" }));
    for (const b of grp.getAllByRole("button")) expect(b).toBeDisabled();
    const tints = within(screen.getByRole("group", { name: "Teinte" }));
    for (const b of tints.getAllByRole("button")) expect(b).toBeDisabled();
    fireEvent.click(big(/^Allumer Bureau$/));
    expect(hass.turnOn).toHaveBeenCalled();
  });

  it("offers 4 paliers, 25 / 50 / 75 / 100 % (D4), the current one selected", () => {
    render(<LightCard entry={ENTRY} />);
    const grp = within(screen.getByRole("group", { name: "Intensité" }));
    expect(grp.getAllByRole("button").map((b) => b.textContent)).toEqual([
      "25 %",
      "50 %",
      "75 %",
      "100 %",
    ]);
    expect(grp.getByRole("button", { name: "75 %" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(grp.getByRole("button", { name: "50 %" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("a palier updates optimistically and calls turn_on brightness_pct", async () => {
    render(<LightCard entry={ENTRY} />);
    const grp = within(screen.getByRole("group", { name: "Intensité" }));
    fireEvent.click(grp.getByRole("button", { name: "50 %" }));
    expect(screen.getByText("Allumée · 50 %")).toBeInTheDocument();
    await waitFor(() =>
      expect(hass.turnOn).toHaveBeenCalledWith({
        target: ENTRY.entityId,
        serviceData: { brightness_pct: 50 },
      }),
    );
  });

  it("tints « Chaude / Neutre / Froide »; Froide calls turn_on at the max kelvin", async () => {
    render(<LightCard entry={ENTRY} />);
    const grp = within(screen.getByRole("group", { name: "Teinte" }));
    expect(grp.getAllByRole("button").map((b) => b.textContent)).toEqual([
      "Chaude",
      "Neutre",
      "Froide",
    ]);
    expect(grp.getByRole("button", { name: "Chaude" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    fireEvent.click(grp.getByRole("button", { name: "Froide" }));
    await waitFor(() =>
      expect(hass.turnOn).toHaveBeenCalledWith({
        target: ENTRY.entityId,
        serviceData: { color_temp_kelvin: 7000 },
      }),
    );
  });

  it("no tints for a brightness-only light", () => {
    hass.modes = ["brightness"];
    render(<LightCard entry={ENTRY} />);
    expect(
      screen.getByRole("group", { name: "Intensité" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Teinte" })).toBeNull();
  });

  it("only the big button for an on/off-only light", () => {
    hass.modes = ["onoff"];
    render(<LightCard entry={ENTRY} />);
    expect(screen.queryByRole("group", { name: "Intensité" })).toBeNull();
    expect(screen.queryByRole("group", { name: "Teinte" })).toBeNull();
    expect(screen.getByText("Allumée")).toBeInTheDocument();
    expect(big(/^Éteindre Bureau$/)).toBeInTheDocument();
  });

  it("a kid's card: 64px big button, 56px paliers AND tints (NFR2)", () => {
    render(<LightCard entry={KID} />);
    expect(big(/^Éteindre Gaspard$/).className).toContain("min-h-[64px]");
    for (const name of ["Intensité", "Teinte"]) {
      const grp = within(screen.getByRole("group", { name }));
      for (const b of grp.getAllByRole("button"))
        expect(b.className).toContain("min-h-[56px]");
    }
  });

  it("an adult's card: 48px paliers and tints", () => {
    render(<LightCard entry={ENTRY} />);
    const grp = within(screen.getByRole("group", { name: "Intensité" }));
    expect(grp.getAllByRole("button")[0].className).toContain("min-h-[48px]");
  });

  it("a timed-out intent reads « Échec »", () => {
    vi.useFakeTimers();
    render(<LightCard entry={ENTRY} />);
    fireEvent.click(big(/^Éteindre Bureau$/));
    // HA never echoes « off »: after lightModel's 5 s the card reverts.
    act(() => vi.advanceTimersByTime(5001));
    vi.useRealTimers();
    expect(screen.getByText("Échec")).toBeInTheDocument();
  });

  it("an intent set by « Tout éteindre » that times out reads « Échec », then clears on a late echo (review P2)", () => {
    vi.useFakeTimers();
    const { rerender } = render(<LightCard entry={ENTRY} />);
    act(() =>
      usePendingStore.getState().setPending(ENTRY.entityId, "off", 5000),
    );
    expect(screen.getByText("Éteinte")).toBeInTheDocument(); // optimistic
    act(() => vi.advanceTimersByTime(5001));
    expect(screen.getByText("Échec")).toBeInTheDocument();
    // HA finally echoes « off ».
    hass.state = "off";
    rerender(<LightCard entry={ENTRY} />);
    vi.useRealTimers();
    expect(screen.queryByText("Échec")).toBeNull();
    expect(screen.getByText("Éteinte")).toBeInTheDocument();
  });

  it("offline: dashed, « Hors ligne », no control (AD-6)", () => {
    hass.connectionStatus = "disconnected";
    const { container } = render(<LightCard entry={ENTRY} />);
    expect(screen.getByText("Hors ligne")).toBeInTheDocument();
    expect(container.firstElementChild!.className).toContain("border-dashed");
    expect(screen.queryByRole("button")).toBeNull();
  });
});
