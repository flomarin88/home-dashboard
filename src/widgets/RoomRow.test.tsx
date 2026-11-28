import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Routes, Route, useParams } from "react-router-dom";

// Mutable mock state (vi.hoisted so the hoisted vi.mock factory can read it).
const state = vi.hoisted(() => ({
  connectionStatus: "connected" as string,
  tempState: "21.53" as string,
  co2State: "620" as string,
  humState: "48" as string,
  noiseState: "42" as string,
  // Per-measure last_changed, so the stamp's source is observable.
  humChanged: "2026-07-15T14:02:00Z" as string,
  // A/C (reference upstairs) and the 1 h histories behind the arrows.
  climState: "cool" as string,
  climSetpoint: 22 as number | null,
  tempHistory: [] as { s: string; lu: number }[],
  co2History: [] as { s: string; lu: number }[],
}));

vi.mock("@hakit/core", () => ({
  useEntity: (id: string) => {
    const last_changed = "2026-07-15T14:02:00Z";
    if (id.startsWith("climate."))
      return {
        state: state.climState,
        last_changed,
        attributes: { temperature: state.climSetpoint },
      };
    if (id.includes("temperature"))
      return {
        state: state.tempState,
        last_changed,
        attributes: { unit_of_measurement: "°C" },
      };
    if (id.includes("carbone"))
      return {
        state: state.co2State,
        last_changed,
        attributes: { unit_of_measurement: "ppm" },
      };
    if (id.includes("humidite"))
      return {
        state: state.humState,
        last_changed: state.humChanged,
        attributes: { unit_of_measurement: "%" },
      };
    if (id.includes("noise"))
      return {
        state: state.noiseState,
        last_changed,
        attributes: { unit_of_measurement: "dB" },
      };
    if (id.includes("batterie"))
      return { state: "80", last_changed, attributes: {} };
    return null;
  },
  useHass: (selector: (s: { connectionStatus: string }) => unknown) =>
    selector({ connectionStatus: state.connectionStatus }),
  useHistory: (id: string) => ({
    entityHistory: id.includes("temperature")
      ? state.tempHistory
      : id.includes("carbone")
        ? state.co2History
        : [],
    coordinates: [],
    timeline: [],
    loading: false,
  }),
}));

import { RoomRow } from "./RoomRow";
import type { RoomId } from "../entities";

function Detail() {
  const { roomId } = useParams();
  return <div>detail:{roomId}</div>;
}

function renderRow(room: RoomId = "salon") {
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <Routes>
        <Route path="/" element={<RoomRow room={room} />} />
        <Route path="/room/:roomId" element={<Detail />} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  state.connectionStatus = "connected";
  state.tempState = "21.53";
  state.co2State = "620";
  state.humState = "48";
  state.noiseState = "42";
  state.humChanged = "2026-07-15T14:02:00Z";
  state.climState = "cool";
  state.climSetpoint = 22;
  state.tempHistory = [];
  state.co2History = [];
});

describe("RoomRow (Story 13.1 — compact home room row)", () => {
  it("shows the label, the formatted temperature, CO₂ and humidity when live", () => {
    renderRow("gaspard");
    expect(screen.getByText("Gaspard")).toBeInTheDocument();
    expect(screen.getByText(/21\.5\s*°C/)).toBeInTheDocument();
    expect(screen.getByText(/620 ppm/)).toBeInTheDocument();
    expect(screen.getByText(/48 %/)).toBeInTheDocument();
    expect(screen.queryByText(/Hors ligne/)).toBeNull();
  });

  it.each([
    ["23.6", "text-t-warm", "+1.6° / clim"],
    ["24.4", "text-security-alert", "+2.4° / clim"],
    ["20.4", "text-t-cool", "\u22121.6° / clim"],
  ])(
    "upstairs %s° vs the A/C's 22° → %s and « %s » (UX-DR34)",
    (temp, cls, words) => {
      state.tempState = temp;
      renderRow("gaspard");
      expect(screen.getByText(new RegExp(`${temp}\\s*°C`)).className).toContain(
        cls,
      );
      const text = screen.getByText(words);
      expect(text.className).toContain(cls); // the words wear the same colour
    },
  );

  it("inside ±0.5° the temperature stays neutral and reads « ≈ consigne »", () => {
    state.tempState = "22.3";
    renderRow("gaspard");
    expect(screen.getByText(/22\.3\s*°C/).className).not.toMatch(
      /text-t-|text-security/,
    );
    expect(screen.getByText("≈ consigne")).toBeInTheDocument();
  });

  it("the Salon compares to its fixed 20° target, not the A/C setpoint", () => {
    state.tempState = "21.4";
    state.climSetpoint = 25; // would read −3.6° / clim if the A/C were used
    renderRow("salon");
    expect(screen.getByText("+1.4° / obj. 20°").className).toContain(
      "text-t-warm",
    );
    expect(screen.queryByText(/\/ clim/)).toBeNull();
  });

  it("A/C off → neutral and « clim arrêtée », even with a readable setpoint (D3)", () => {
    state.tempState = "25";
    state.climState = "off";
    renderRow("gaspard");
    expect(screen.getByText(/25\.0\s*°C/).className).not.toMatch(
      /text-t-|text-security/,
    );
    expect(screen.getByText("clim arrêtée")).toBeInTheDocument();
  });

  it("A/C running without a setpoint (fan_only) → « pas de consigne », no colour", () => {
    state.tempState = "25";
    state.climState = "fan_only";
    state.climSetpoint = null;
    renderRow("nathan");
    expect(screen.getByText("pas de consigne")).toBeInTheDocument();
    expect(screen.getByText(/25\.0\s*°C/).className).not.toMatch(
      /text-t-|text-security/,
    );
  });

  it.each([
    ["21.0", "en hausse"], // +0.5 over the hour
    ["21.5", "stable"],
    ["22.0", "en baisse"],
  ])("temperature arrow: 1 h ago %s°, now 21.5° → « %s »", (ago, label) => {
    state.tempHistory = [{ s: ago, lu: 1000 }];
    renderRow("gaspard");
    expect(screen.getByRole("img", { name: label })).toBeInTheDocument();
  });

  it("CO₂ arrow: +150 ppm over the hour → « en hausse » inside the pill", () => {
    state.co2History = [{ s: "470", lu: 1000 }];
    renderRow("gaspard");
    const pill = screen.getByText(/620 ppm/);
    expect(
      pill.querySelector('[role="img"][aria-label="en hausse"]'),
    ).not.toBeNull();
  });

  it("no history yet → no visible arrow, its room kept (no jump)", () => {
    renderRow("gaspard");
    expect(
      screen.queryByRole("img", { name: /en hausse|stable|en baisse/ }),
    ).toBeNull();
    expect(
      screen.getByText(/21\.5\s*°C/).querySelector(".invisible"),
    ).not.toBeNull();
  });

  it.each([
    ["620", "text-security-ok"],
    ["1400", "text-accent-lights"],
    ["2300", "text-security-alert"],
  ])(
    "colours CO₂ %s ppm with %s (existing 1000/2000 thresholds)",
    (co2, cls) => {
      state.co2State = co2;
      renderRow("gaspard");
      expect(screen.getByText(new RegExp(`${co2} ppm`)).className).toContain(
        cls,
      );
    },
  );

  it("shows the dB for the Salon's sonomètre only", () => {
    const { unmount } = renderRow("salon");
    expect(screen.getByText(/42 dB/)).toBeInTheDocument();
    unmount();
    renderRow("nathan");
    expect(screen.queryByText(/dB/)).toBeNull();
  });

  it("shows the module battery for a battery-powered bedroom", () => {
    renderRow("nathan");
    expect(screen.getByLabelText(/Batterie 80 %/)).toBeInTheDocument();
  });

  it("goes offline when ONLY the CO₂ is stale — last temperature kept, pill, dashed", () => {
    state.co2State = "unavailable";
    renderRow("gaspard");
    expect(screen.getByText(/Hors ligne/)).toBeInTheDocument();
    expect(screen.getByText(/21\.5\s*°C/)).toBeInTheDocument(); // never blank
    expect(screen.getByRole("button").className).toContain("border-dashed");
  });

  it("socket lost: keeps EVERY last value, attenuated, with the compact timestamped pill", () => {
    state.connectionStatus = "disconnected";
    state.co2State = "2300"; // would be red if live
    renderRow("salon");
    expect(screen.getByText(/21\.5/)).toBeInTheDocument();
    // CO₂, humidity and dB stay visible (decision 2026-11-27)…
    const co2 = screen.getByText(/2300 ppm/);
    expect(screen.getByText(/48 %/)).toBeInTheDocument();
    expect(screen.getByText(/42 dB/)).toBeInTheDocument();
    // …but the CO₂ loses its air-quality colour: a stale colour would mislead.
    expect(co2.className).not.toMatch(/text-security|text-accent/);
    // Compact pill: HH:MM visible, the full sentence in the accessible text.
    expect(screen.getByText(/^\d{2}:\d{2}$/)).toBeInTheDocument();
    expect(
      screen.getByText(/Hors ligne · dernière donnée \d{2}:\d{2}/),
    ).toHaveClass("sr-only");
  });

  it.each([
    // One stale measure, A/C still live: the reference stays known, so only
    // the offline guard keeps the colour and the arrows away.
    ["gaspard, only the CO₂ stale", "gaspard", "connected", "unavailable"],
    // Socket lost on the Salon: its 20° target needs no live A/C.
    ["Salon, socket lost", "salon", "disconnected", "620"],
  ])(
    "offline (%s): no gap colour, no gap text, no arrow — the stamp takes its place",
    (_, room, connection, co2) => {
      state.connectionStatus = connection;
      state.co2State = co2;
      state.tempState = "24.4"; // hot if live (vs 22° and vs 20°)
      state.tempHistory = [{ s: "23.0", lu: 1000 }]; // ↑ if live
      state.co2History = [{ s: "400", lu: 1000 }];
      renderRow(room as RoomId);
      expect(screen.getByRole("button").className).toContain("border-dashed");
      expect(screen.getByText(/24\.4\s*°C/).className).not.toMatch(
        /text-t-|text-security/,
      );
      expect(screen.queryByText(/\/ clim|\/ obj\.|≈/)).toBeNull();
      expect(
        screen.queryByRole("img", { name: /en hausse|stable|en baisse/ }),
      ).toBeNull();
      expect(screen.getByText(/^Hors ligne/)).toHaveClass("sr-only");
    },
  );

  it("dates the stamp from the OLDEST stale value, not the temperature", () => {
    state.connectionStatus = "disconnected"; // every value frozen, all stale
    state.humChanged = "2026-07-15T09:45:00Z"; // humidity is the oldest
    renderRow("gaspard");
    // 09:45Z = 11:45 in Paris (CEST); the temperature's 14:02Z would be 16:02.
    expect(screen.getByText("11:45")).toBeInTheDocument();
    expect(screen.queryByText("16:02")).toBeNull();
  });

  it("goes offline when ONLY the Salon's dB is stale (AD-6, every displayed measure)", () => {
    state.noiseState = "unavailable";
    renderRow("salon");
    expect(screen.getByRole("button").className).toContain("border-dashed");
    expect(screen.getByText(/Hors ligne/)).toBeInTheDocument();
  });

  it("shows offline (not a perpetual skeleton) when connected but unavailable from the start", () => {
    state.tempState = "unavailable"; // connected, but never a value
    const { container } = renderRow("gaspard");
    expect(container.querySelector(".animate-pulse")).toBeNull();
    expect(screen.getByText(/—\s*°C/)).toBeInTheDocument();
    // No timestamp known: the compact stamp shows "—", not the wide
    // "Hors ligne" (decision D1, code review 13.1) — the sentence stays sr-only.
    expect(screen.getByText("—")).toHaveAttribute("aria-hidden");
    expect(screen.getByText("Hors ligne")).toHaveClass("sr-only");
  });

  it("shows a sofa glyph for the Salon, a bed glyph for a bedroom", () => {
    const { unmount } = renderRow("salon");
    expect(screen.getByTestId("room-icon-living")).toBeInTheDocument();
    expect(screen.queryByTestId("room-icon-bedroom")).toBeNull();
    unmount();
    renderRow("nathan");
    expect(screen.getByTestId("room-icon-bedroom")).toBeInTheDocument();
    expect(screen.queryByTestId("room-icon-living")).toBeNull();
  });

  it("shows no battery for the mains-powered Salon", () => {
    renderRow("salon");
    expect(screen.queryByLabelText(/Batterie/)).toBeNull();
  });

  it("shows skeletons before the first data — not the offline pill", () => {
    state.connectionStatus = "pending";
    state.tempState = "unavailable";
    const { container } = renderRow("gaspard");
    expect(container.querySelector(".animate-pulse")).toBeInTheDocument();
    expect(screen.queryByText(/Hors ligne/)).toBeNull();
    expect(screen.queryByText(/°C/)).toBeNull();
  });

  it("is ONE button that opens the room detail", () => {
    renderRow("gaspard");
    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(1);
    fireEvent.click(buttons[0]);
    expect(screen.getByText("detail:gaspard")).toBeInTheDocument();
  });
});
