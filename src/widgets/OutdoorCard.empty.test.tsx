import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

// No camera mapped: the card must not render at all (epic 13: a card without a
// source stays out — no empty « Extérieur » frame eating the column's height).
vi.mock("../entities", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../entities")>()),
  camerasConfig: () => ({ cameras: [] }),
}));
vi.mock("@hakit/core", () => ({
  useEntity: () => null,
  useHass: (selector: (s: { connectionStatus: string }) => unknown) =>
    selector({ connectionStatus: "connected" }),
  useHistory: () => ({ entityHistory: [] }),
}));

import { OutdoorCard } from "./OutdoorCard";

describe("OutdoorCard without a mapped camera (Story 4.2, AC 2)", () => {
  it("renders nothing", () => {
    const { container } = render(
      <MemoryRouter>
        <OutdoorCard />
      </MemoryRouter>,
    );
    expect(container.innerHTML).toBe("");
  });
});
