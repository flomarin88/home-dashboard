import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";

const cfg = vi.hoisted(() => ({
  scenes: [] as unknown[],
  automations: [] as unknown[],
}));
vi.mock("../entities", async (orig) => ({
  ...(await orig<typeof import("../entities")>()),
  scenesConfig: () => cfg.scenes,
  automationsConfig: () => cfg.automations,
}));

import { ConnectingZones } from "./ConnectingZones";
import { HOME_COLUMNS } from "../pages/home-columns";

beforeEach(() => {
  cfg.scenes = [];
  cfg.automations = [];
});

describe("ConnectingZones (Story 13.3, AC 10 — pays TD-12)", () => {
  it("empty config: 2 columns, like the home", () => {
    render(<ConnectingZones />);
    expect(screen.getByTestId("connecting-grid").className).toContain(
      HOME_COLUMNS[2],
    );
    expect(screen.getAllByTestId("connecting-col")).toHaveLength(2);
  });

  it.each([
    ["a scene", () => (cfg.scenes = [{}])],
    ["an automation", () => (cfg.automations = [{}])],
  ])("%s configured: 3 columns, like the home", (_, setup) => {
    setup();
    render(<ConnectingZones />);
    expect(screen.getByTestId("connecting-grid").className).toContain(
      HOME_COLUMNS[3],
    );
    expect(screen.getAllByTestId("connecting-col")).toHaveLength(3);
  });

  it("mirrors the right column: Tesla, Extérieur, then Maison (not the old 2×2 grid)", () => {
    render(<ConnectingZones />);
    const right = screen.getAllByTestId("connecting-col")[1];
    expect(right.children).toHaveLength(3);
    expect(right.children[0].className).toContain("h-[211px]");
    expect(right.children[1].className).toContain("h-[132px]");
    // 13.4: Maison holds 2 tiles (vacuum, watering), the light left it.
    const maison = right.children[2].querySelector(".grid-cols-2")!;
    expect(maison.children).toHaveLength(2);
  });

  it("mirrors the left column (13.4): Ambiance with 72px rows, then the lights summary", () => {
    render(<ConnectingZones />);
    const left = screen.getAllByTestId("connecting-col")[0];
    expect(left.children).toHaveLength(2);
    const ambiance = left.children[0];
    expect(ambiance.querySelectorAll(".h-\\[72px\\]")).toHaveLength(4);
    expect(left.children[1].className).toContain("h-[66px]");
  });
});
