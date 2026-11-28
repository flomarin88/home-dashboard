import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";

// Composition test: every tile has its own behaviour suite, so here they are
// stubs that only reveal WHICH tile is rendered WHERE. The real tiles render
// together in the WebKit layout test (HomeByDomain.layout.test.tsx).
vi.mock("../widgets/RoomRow", () => ({
  RoomRow: ({ room }: { room: string }) => (
    <div data-testid="room-row">{room}</div>
  ),
}));
vi.mock("../widgets/ClimateTile", () => ({
  ClimateTile: () => <div>stub:climate</div>,
}));
vi.mock("../widgets/VacuumTile", () => ({
  VacuumTile: () => <div>stub:vacuum</div>,
}));
vi.mock("../widgets/CoursesTile", () => ({
  CoursesTile: () => <div>stub:courses</div>,
}));
vi.mock("../widgets/LightTile", () => ({
  LightTile: ({ entry }: { entry: { entityId: string } }) => (
    <div>stub:light:{entry.entityId}</div>
  ),
}));
vi.mock("../widgets/PlantTile", () => ({
  PlantTile: () => <div>stub:plant</div>,
}));
vi.mock("../widgets/TeslaCard", () => ({
  TeslaCard: () => <div>stub:tesla</div>,
}));
vi.mock("../widgets/OutdoorCard", () => ({
  OutdoorCard: () => <div>stub:outdoor</div>,
}));

import { HomeByDomain } from "./HomeByDomain";
import { HOME_COLUMNS } from "./home-columns";
import { lights } from "../entities";

describe("HomeByDomain (Story 13.1 — domain columns)", () => {
  it("lays out 2 columns while the centre column has no content (D1)", () => {
    render(<HomeByDomain />);
    const grid = screen.getByTestId("home-grid");
    expect(grid.className).toContain(HOME_COLUMNS[2]);
    expect(screen.getAllByTestId("home-col")).toHaveLength(2);
  });

  it("titles the left card « Ambiance » and the right card « Maison »", () => {
    render(<HomeByDomain />);
    const [left, right] = screen.getAllByTestId("home-col");
    expect(within(left).getByRole("heading").textContent).toBe("Ambiance");
    expect(within(right).getByRole("heading").textContent).toBe("Maison");
  });

  it("puts the A/C tile then the 4 rooms, upstairs first, in Ambiance", () => {
    render(<HomeByDomain />);
    const [left] = screen.getAllByTestId("home-col");
    expect(within(left).getByText("stub:climate")).toBeInTheDocument();
    expect(
      within(left)
        .getAllByTestId("room-row")
        .map((r) => r.textContent),
    ).toEqual(["chambre_parents", "gaspard", "nathan", "salon"]);
    // A/C first: it precedes the first room row in document order.
    const climate = within(left).getByText("stub:climate");
    const firstRow = within(left).getAllByTestId("room-row")[0];
    expect(
      climate.compareDocumentPosition(firstRow) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("stacks Tesla, then « Extérieur », then « Maison » in the right column (Stories 12.1, 4.2)", () => {
    render(<HomeByDomain />);
    const [left, right] = screen.getAllByTestId("home-col");
    expect(within(left).queryByText("stub:outdoor")).toBeNull();
    expect(within(left).queryByText("stub:tesla")).toBeNull();
    const outdoor = within(right).getByText("stub:outdoor");
    expect(right.firstElementChild).toBe(within(right).getByText("stub:tesla"));
    expect(right.children[1]).toBe(outdoor);
    expect(
      outdoor.compareDocumentPosition(within(right).getByRole("heading")) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("puts vacuum, every mapped light and watering in Maison (D2)", () => {
    render(<HomeByDomain />);
    const [, right] = screen.getAllByTestId("home-col");
    expect(within(right).getByText("stub:vacuum")).toBeInTheDocument();
    expect(within(right).getByText("stub:plant")).toBeInTheDocument();
    expect(lights().length).toBeGreaterThan(0);
    for (const l of lights()) {
      expect(
        within(right).getByText(`stub:light:${l.entityId}`),
      ).toBeInTheDocument();
    }
  });

  it("no longer shows the groceries tile (Florian, 2026-11-28: room for the Tesla card)", () => {
    render(<HomeByDomain />);
    expect(screen.queryByText("stub:courses")).toBeNull();
  });

  it("lays « Maison » out in 3 columns: vacuum, light and watering on one row (Story 12.1, D1)", () => {
    render(<HomeByDomain />);
    const grid = screen.getByText("stub:vacuum").parentElement!;
    expect(grid.className).toContain("grid-cols-3");
  });

  it("renders no placeholder for the domains still to come", () => {
    const { container } = render(<HomeByDomain />);
    // (Tesla and Extérieur are no longer « to come »: they are stubbed here.)
    expect(container.textContent).not.toMatch(/Scènes|Volets|bientôt/i);
  });
});
