import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";

// Stub Recharts — we assert our own wrapper/branches, not the library's rendering.
vi.mock("recharts", () => ({
  ResponsiveContainer: ({ children }: { children: unknown }) => children,
  LineChart: ({ children }: { children: unknown }) => children,
  Line: () => null,
  XAxis: () => null,
  YAxis: () => null,
  CartesianGrid: () => null,
  Tooltip: () => null,
  ReferenceLine: () => null,
  // Rendered with its label so the min / max WORDS can be asserted (13.6).
  ReferenceDot: ({
    x,
    y,
    fill,
    label,
  }: {
    x: number;
    y: number;
    fill: string;
    label: { value: string };
  }) => (
    <span data-testid="extreme-dot" data-x={x} data-y={y} data-fill={fill}>
      {label.value}
    </span>
  ),
}));

import SensorHistoryChart from "./SensorHistoryChart";

const props = {
  color: "var(--color-accent-climate)",
  ariaLabel: "Historique — Température (24 h)",
  unit: "°C",
  decimals: 1,
};

describe("SensorHistoryChart", () => {
  it("renders the labelled chart region when there are ≥2 points", () => {
    render(
      <SensorHistoryChart
        {...props}
        series={[
          { t: 1_752_000_000_000, value: 21 },
          { t: 1_752_003_600_000, value: 22 },
        ]}
      />,
    );
    expect(
      screen.getByRole("img", { name: /Historique — Température/i }),
    ).toBeInTheDocument();
  });

  it("shows a placeholder (never blank) with insufficient data", () => {
    render(
      <SensorHistoryChart
        {...props}
        series={[{ t: 1_752_000_000_000, value: 21 }]}
      />,
    );
    expect(screen.getByText(/Pas d'historique/)).toBeInTheDocument();
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("marks min and max with a WORD and the value scale's colours (13.6)", () => {
    render(
      <SensorHistoryChart
        {...props}
        series={[
          { t: 1, value: 6 },
          { t: 2, value: 4.8 },
          { t: 3, value: 9.6 },
        ]}
        extremes={{ min: { t: 2, value: 4.8 }, max: { t: 3, value: 9.6 } }}
      />,
    );
    const dots = screen.getAllByTestId("extreme-dot");
    expect(dots.map((d) => d.textContent)).toEqual(["min 4.8°", "max 9.6°"]);
    expect(dots[0]).toHaveAttribute("data-fill", "var(--color-t-cool)");
    expect(dots[0]).toHaveAttribute("data-x", "2");
    expect(dots[1]).toHaveAttribute("data-fill", "var(--color-t-warm)");
    expect(dots[1]).toHaveAttribute("data-y", "9.6");
  });

  it("draws no mark without the prop (room detail, Électricité unchanged)", () => {
    render(
      <SensorHistoryChart
        {...props}
        series={[
          { t: 1, value: 6 },
          { t: 2, value: 4.8 },
        ]}
      />,
    );
    expect(screen.queryByTestId("extreme-dot")).toBeNull();
  });
});
