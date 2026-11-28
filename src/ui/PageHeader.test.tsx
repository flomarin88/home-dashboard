import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { PageHeader } from "./PageHeader";

function renderHeader(right?: React.ReactNode) {
  return render(
    <MemoryRouter initialEntries={["/page"]}>
      <Routes>
        <Route
          path="/page"
          element={
            <PageHeader
              title="Météo extérieure"
              icon={<svg data-testid="icon" aria-hidden="true" />}
              right={right}
            />
          }
        />
        <Route path="/" element={<div>home-page</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("PageHeader (Story 13.6)", () => {
  it("names the page in a heading, the icon beside its label (UX-DR37)", () => {
    renderHeader();
    const heading = screen.getByRole("heading", { name: "Météo extérieure" });
    expect(heading).toContainElement(screen.getByTestId("icon"));
    expect(heading.className).toMatch(/text-page-title/);
  });

  it("« Accueil » goes back home", () => {
    renderHeader();
    fireEvent.click(screen.getByRole("button", { name: /Accueil/i }));
    expect(screen.getByText("home-page")).toBeInTheDocument();
  });

  it("is a 44px target and the row is one 52px row", () => {
    const { container } = renderHeader();
    expect(screen.getByRole("button", { name: /Accueil/i }).className).toMatch(
      /min-h-\[44px\]/,
    );
    expect(container.firstElementChild!.className).toMatch(/h-\[52px\]/);
  });

  it("renders the right-hand slot", () => {
    renderHeader(<span>batterie</span>);
    expect(screen.getByText("batterie")).toBeInTheDocument();
  });
});
