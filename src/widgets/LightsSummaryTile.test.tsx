import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

const group = vi.hoisted(() => ({
  litCount: 1,
  allStale: false,
  turnOff: vi.fn(),
}));
vi.mock("./useLightsGroup", () => ({ useLightsGroup: () => group }));
const nav = vi.hoisted(() => vi.fn());
vi.mock("react-router-dom", () => ({ useNavigate: () => nav }));

import { LightsSummaryTile } from "./LightsSummaryTile";

beforeEach(() => {
  group.litCount = 1;
  group.allStale = false;
  group.turnOff.mockClear();
  nav.mockClear();
});

describe("LightsSummaryTile (Story 13.4, AC 2, 8)", () => {
  it("shows « Lumières », the count in words and one « Tout éteindre » button", () => {
    render(<LightsSummaryTile />);
    expect(screen.getByText("Lumières ›")).toBeInTheDocument();
    expect(screen.getByText("1 allumée")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Éteindre toutes les lumières" })
        .textContent,
    ).toBe("Tout éteindre");
  });

  it("« Tout éteindre » turns everything off with the toast label", () => {
    render(<LightsSummaryTile />);
    fireEvent.click(
      screen.getByRole("button", { name: "Éteindre toutes les lumières" }),
    );
    expect(group.turnOff).toHaveBeenCalledWith("Lumières éteintes");
    expect(nav).not.toHaveBeenCalled();
  });

  it("the rest of the tile opens /lumieres, named with its count", () => {
    group.litCount = 3;
    render(<LightsSummaryTile />);
    fireEvent.click(
      screen.getByRole("button", {
        name: "Lumières : 3 allumées. Ouvrir la page",
      }),
    );
    expect(nav).toHaveBeenCalledWith("/lumieres");
  });

  it("nothing on: « Tout est éteint », the button stays, disabled", () => {
    group.litCount = 0;
    render(<LightsSummaryTile />);
    expect(screen.getByText("Tout est éteint")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Éteindre toutes les lumières" }),
    ).toBeDisabled();
  });

  it("offline: dashed, « Hors ligne », button disabled, the page still opens", () => {
    group.allStale = true;
    group.litCount = 0;
    const { container } = render(<LightsSummaryTile />);
    expect(screen.getByText("Hors ligne")).toBeInTheDocument();
    expect(container.firstElementChild!.className).toContain("border-dashed");
    expect(
      screen.getByRole("button", { name: "Éteindre toutes les lumières" }),
    ).toBeDisabled();
    fireEvent.click(
      screen.getByRole("button", { name: /^Lumières : hors ligne/ }),
    );
    expect(nav).toHaveBeenCalledWith("/lumieres");
  });

  it("announces the count through a stable status region", () => {
    const { rerender } = render(<LightsSummaryTile />);
    const status = screen.getByRole("status");
    expect(status.textContent).toBe("Lumières : 1 allumée");
    group.litCount = 0;
    rerender(<LightsSummaryTile />);
    expect(screen.getByRole("status")).toBe(status);
    expect(status.textContent).toBe("Lumières : tout est éteint");
  });
});
