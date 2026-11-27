import { describe, it, expect, vi } from "vitest";
import type { ReactNode } from "react";
import { render, screen } from "@testing-library/react";

// Mount the app as if HA were configured: the provider becomes a pass-through
// and every HA-backed widget a stub, so this test sees only the COMPOSITION of
// the kiosk shell — which chips sit in the top bar.
vi.mock("./hakit", () => ({
  isConfigured: true,
  HakitProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock("./pages/Home", () => ({ Home: () => <div>stub:home</div> }));
vi.mock("./widgets/TopBarWeather", () => ({
  TopBarWeather: () => <div data-testid="chip">weather</div>,
}));
vi.mock("./widgets/ElectricityTile", () => ({
  ElectricityTile: () => <div data-testid="chip">electricity</div>,
}));
vi.mock("./widgets/TurtleTile", () => ({
  TurtleTile: () => <div data-testid="chip">turtles</div>,
}));
vi.mock("./widgets/BinTile", () => ({
  BinTile: () => <div data-testid="chip">bins</div>,
}));
vi.mock("./widgets/AgendaTile", () => ({
  AgendaTile: () => <div data-testid="chip">agenda</div>,
}));
vi.mock("./widgets/PlantTile", () => ({
  PlantTile: () => <div data-testid="chip">plants</div>,
}));

import App from "./App";

describe("App — top bar (Story 13.1)", () => {
  it("carries 5 chips, watering no longer among them (moved to the Maison card)", () => {
    render(<App />);
    expect(screen.getByText("stub:home")).toBeInTheDocument();
    expect(screen.getAllByTestId("chip").map((c) => c.textContent)).toEqual([
      "weather",
      "electricity",
      "turtles",
      "bins",
      "agenda",
    ]);
  });
});
