import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { EntityEntry } from "../entities";

const cfg = vi.hoisted(() => ({ lights: [] as unknown[] }));
vi.mock("../entities", async (orig) => ({
  ...(await orig<typeof import("../entities")>()),
  lights: () => cfg.lights,
}));
vi.mock("../hakit", async (orig) => ({
  ...(await orig<typeof import("../hakit")>()),
  isConfigured: true,
}));
// Each card has its own suite (LightCard.test.tsx): here, WHERE they go.
vi.mock("../widgets/LightCard", () => ({
  LightCard: ({ entry }: { entry: EntityEntry }) => (
    <div data-testid="light-card">{entry.label}</div>
  ),
}));
const groups = vi.hoisted(() => ({
  calls: [] as { ids: string[]; label: string }[],
  lit: 2,
}));
vi.mock("../widgets/useLightsGroup", () => ({
  useLightsGroup: (entries: EntityEntry[]) => ({
    litCount: groups.lit,
    allStale: false,
    turnOff: (label: string) =>
      groups.calls.push({ ids: entries.map((e) => e.entityId), label }),
  }),
}));

import { LightsDetail } from "./LightsDetail";

const light = (id: string, floor: "rdc" | "etage1"): EntityEntry => ({
  entityId: `light.${id}`,
  room: "salon",
  domain: "light",
  service: "light.toggle",
  label: id,
  floor,
  kid: false,
});

const renderPage = () =>
  render(
    <MemoryRouter>
      <LightsDetail />
    </MemoryRouter>,
  );

beforeEach(() => {
  cfg.lights = [light("bureau", "rdc")];
  groups.calls = [];
  groups.lit = 2;
});

describe("LightsDetail — /lumieres (Story 13.4, AC 4, 5)", () => {
  it("as shipped: one RDC row, one card (D2), no Étage row", () => {
    renderPage();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toContain(
      "Lumières",
    );
    expect(screen.getByText("Rez-de-chaussée")).toBeInTheDocument();
    expect(screen.queryByText("Étage")).toBeNull();
    expect(
      screen.getAllByTestId("light-card").map((c) => c.textContent),
    ).toEqual(["bureau"]);
  });

  it("RDC row first, then Étage; each a 4-column grid", () => {
    cfg.lights = [light("parents", "etage1"), light("bureau", "rdc")];
    renderPage();
    const rows = screen.getAllByTestId("lights-floor");
    expect(rows.map((r) => r.dataset.floor)).toEqual(["rdc", "etage1"]);
    for (const r of rows)
      expect(r.querySelector(".grid-cols-4")).not.toBeNull();
  });

  it("header: the count and « Tout éteindre » for the whole house", () => {
    cfg.lights = [light("bureau", "rdc"), light("parents", "etage1")];
    renderPage();
    expect(screen.getByText("2 allumées")).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Éteindre toutes les lumières" }),
    );
    expect(groups.calls).toContainEqual({
      ids: ["light.bureau", "light.parents"],
      label: "Lumières éteintes",
    });
  });

  it("header button is 48px (target-min) and the page has a stable status (review P2)", () => {
    const { rerender } = renderPage();
    expect(
      screen.getByRole("button", { name: "Éteindre toutes les lumières" })
        .className,
    ).toContain("min-h-[48px]");
    const status = screen.getByRole("status");
    expect(status.textContent).toBe("Lumières : 2 allumées");
    groups.lit = 0;
    rerender(
      <MemoryRouter>
        <LightsDetail />
      </MemoryRouter>,
    );
    expect(screen.getByRole("status")).toBe(status);
    expect(status.textContent).toBe("Lumières : tout est éteint");
  });

  it("header button disabled when nothing is on", () => {
    groups.lit = 0;
    renderPage();
    expect(screen.getByText("Tout est éteint")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Éteindre toutes les lumières" }),
    ).toBeDisabled();
  });

  it("« Tout l'étage » in the 4th cell of a floor with 2 or 3 lights (D3)", () => {
    cfg.lights = [
      light("parents", "etage1"),
      light("gaspard", "etage1"),
      light("nathan", "etage1"),
    ];
    renderPage();
    const row = screen.getAllByTestId("lights-floor")[0];
    const cells = row.querySelector(".grid-cols-4")!.children;
    expect(cells).toHaveLength(4);
    const master = within(cells[3] as HTMLElement);
    expect(master.getByText("Tout l'étage")).toBeInTheDocument();
    expect(master.queryByText(/Veilleuse/)).toBeNull();
    const floorBtn = master.getByRole("button", { name: "Éteindre l'étage" });
    expect(floorBtn.textContent).toBe("Éteindre l'étage");
    fireEvent.click(floorBtn);
    expect(groups.calls).toContainEqual({
      ids: ["light.parents", "light.gaspard", "light.nathan"],
      label: "Étage éteint",
    });
  });

  it("each floor cell has its own VoiceOver name and toast (review P3)", () => {
    cfg.lights = [
      light("bureau", "rdc"),
      light("salon", "rdc"),
      light("parents", "etage1"),
      light("gaspard", "etage1"),
    ];
    renderPage();
    fireEvent.click(
      screen.getByRole("button", { name: "Éteindre le rez-de-chaussée" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Éteindre l'étage" }));
    expect(groups.calls.map((c) => c.label)).toEqual([
      "Rez-de-chaussée éteint",
      "Étage éteint",
    ]);
  });

  it("no floor cell with a single light (a duplicate of its big button)", () => {
    renderPage();
    expect(screen.queryByText("Tout l'étage")).toBeNull();
  });

  it("no 5th cell on a floor that already has 4 lights (mock: the RDC row)", () => {
    cfg.lights = ["a", "b", "c", "d"].map((id) => light(id, "rdc"));
    renderPage();
    expect(screen.queryByText("Tout l'étage")).toBeNull();
    expect(screen.getAllByTestId("light-card")).toHaveLength(4);
  });

  it("the fixed note on supported capabilities", () => {
    renderPage();
    expect(
      screen.getByText(
        "Les paliers et les teintes n'apparaissent que si la lampe les supporte.",
      ),
    ).toBeInTheDocument();
  });
});
