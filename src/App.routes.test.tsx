import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";

// Story 13.3, AC 7: `/automatisations` is in the router only when the config
// lists a scene or an automation (review P3-5). Unconfigured HA (test env):
// the page renders its « non configurées » sentence, which proves the route.
const cfg = vi.hoisted(() => ({
  scenes: [] as unknown[],
  automations: [] as unknown[],
}));
vi.mock("./entities", async (orig) => ({
  ...(await orig<typeof import("./entities")>()),
  scenesConfig: () => cfg.scenes,
  automationsConfig: () => cfg.automations,
}));

import App from "./App";

const PAGE = "Scènes et automatisations non configurées.";

beforeEach(() => {
  cfg.scenes = [];
  cfg.automations = [];
  window.history.pushState({}, "", "/#/automatisations");
});
afterEach(() => {
  cleanup();
  window.history.pushState({}, "", "/");
});

describe("App routes — /automatisations (Story 13.3, AC 7)", () => {
  it("is absent while both lists are empty", () => {
    render(<App />);
    expect(screen.queryByText(PAGE)).toBeNull();
  });

  it("is mounted once a scene is configured", () => {
    cfg.scenes = [{}];
    render(<App />);
    expect(screen.getByText(PAGE)).toBeInTheDocument();
  });

  it("is mounted once an automation is configured", () => {
    cfg.automations = [{}];
    render(<App />);
    expect(screen.getByText(PAGE)).toBeInTheDocument();
  });
});

describe("App routes — /lumieres (Story 13.4, AC 4)", () => {
  it("is always mounted (the Bureau light is configured)", () => {
    window.history.pushState({}, "", "/#/lumieres");
    render(<App />);
    expect(screen.getByText("Lumières non configurées.")).toBeInTheDocument();
  });
});
