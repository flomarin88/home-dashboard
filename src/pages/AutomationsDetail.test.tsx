import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import type { AutomationRef, SceneRef } from "../entities";

const ha = vi.hoisted(() => ({
  configured: true,
  states: {} as Record<string, string>,
  turnOff: vi.fn(),
  sent: [] as Record<string, unknown>[],
  scenes: [] as SceneRef[],
  automations: [] as AutomationRef[],
}));

vi.mock("../hakit", () => ({
  get isConfigured() {
    return ha.configured;
  },
}));
vi.mock("@hakit/core", () => ({
  useEntity: (id: string) =>
    ha.states[id] === undefined
      ? null
      : {
          state: ha.states[id],
          attributes: {},
          service: { turnOff: ha.turnOff, turnOn: vi.fn() },
        },
  useHass: (
    selector: (s: { connectionStatus: string; connection: unknown }) => unknown,
  ) =>
    selector({
      connectionStatus: "connected",
      connection: {
        sendMessagePromise: (msg: Record<string, unknown>) => {
          ha.sent.push(msg);
          return new Promise(() => {});
        },
      },
    }),
}));
vi.mock("../entities", async (orig) => ({
  ...(await orig<typeof import("../entities")>()),
  scenesConfig: () => ha.scenes,
  automationsConfig: () => ha.automations,
}));

import { AutomationsDetail } from "./AutomationsDetail";

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/automatisations"]}>
      <Routes>
        <Route path="/automatisations" element={<AutomationsDetail />} />
        <Route path="/" element={<p>ACCUEIL</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  ha.configured = true;
  ha.turnOff.mockReset();
  ha.sent = [];
  ha.scenes = Array.from({ length: 8 }, (_, i) => ({
    entityId: `script.s${i}`,
    label: `Scène ${i}`,
    icon: "moon" as const,
    description: `Fait la chose ${i}`,
  }));
  ha.automations = Array.from({ length: 5 }, (_, i) => ({
    entityId: `automation.a${i}`,
    label: `Auto ${i}`,
    icon: "plane" as const,
    description: `Règle numéro ${i}`,
  }));
  ha.states = {};
  for (const x of [...ha.scenes, ...ha.automations])
    ha.states[x.entityId] = "on";
});

describe("AutomationsDetail (Story 13.3, AC 7)", () => {
  it("headed « Scènes & automatisations », « ‹ Accueil » goes home", () => {
    renderPage();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Scènes & automatisations",
    );
    fireEvent.click(screen.getByRole("button", { name: /Accueil/ }));
    expect(screen.getByText("ACCUEIL")).toBeTruthy();
  });

  it("lists EVERY automation (not just three) with its sentence and the same pill", () => {
    renderPage();
    const list = screen.getByTestId("automations-list");
    expect(within(list).getAllByRole("listitem")).toHaveLength(5);
    expect(within(list).getByText("Règle numéro 4")).toBeTruthy();
    fireEvent.click(
      within(list).getByRole("button", { name: "Auto 0 : active. Suspendre" }),
    );
    expect(ha.turnOff).toHaveBeenCalledTimes(1);
  });

  it("lists EVERY scene (not just six) with what it does, tappable", () => {
    renderPage();
    const list = screen.getByTestId("scenes-list");
    expect(
      within(list).getAllByRole("button", { name: /^Lancer la scène/ }),
    ).toHaveLength(8);
    expect(within(list).getByText("Fait la chose 7")).toBeTruthy();
    fireEvent.click(
      within(list).getByRole("button", { name: "Lancer la scène Scène 7" }),
    );
    expect(ha.sent[0]).toMatchObject({ service: "turn_on" });
  });

  it("says where automations are made", () => {
    renderPage();
    expect(
      screen.getByText(
        "Suspendre une automatisation coupe ses déclenchements jusqu'à réactivation. Les créer et les modifier se fait dans Home Assistant.",
      ),
    ).toBeTruthy();
  });

  it("unconfigured HA, or both lists empty: a header and a sentence, no hook", () => {
    ha.configured = false;
    const { unmount } = renderPage();
    expect(
      screen.getByText("Scènes et automatisations non configurées."),
    ).toBeTruthy();
    unmount();
    ha.configured = true;
    ha.scenes = [];
    ha.automations = [];
    renderPage();
    expect(
      screen.getByText("Scènes et automatisations non configurées."),
    ).toBeTruthy();
  });
});
