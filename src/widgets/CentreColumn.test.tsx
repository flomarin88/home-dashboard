import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import type { AutomationRef, SceneRef } from "../entities";

const ha = vi.hoisted(() => ({
  connectionStatus: "connected" as string,
  states: {} as Record<string, string | undefined>,
  attrs: {} as Record<string, Record<string, unknown>>,
  svc: {} as Record<string, Record<string, ReturnType<typeof vi.fn>>>,
  sent: [] as Record<string, unknown>[],
  scenes: [] as SceneRef[],
  automations: [] as AutomationRef[],
}));

vi.mock("@hakit/core", () => ({
  useEntity: (id: string) => {
    const state = ha.states[id];
    if (state === undefined) return null;
    return {
      entity_id: id,
      state,
      last_changed: "2026-11-29T07:00:00Z",
      attributes: ha.attrs[id] ?? {},
      service: ha.svc[id],
    };
  },
  useHass: (
    selector: (s: { connectionStatus: string; connection: unknown }) => unknown,
  ) =>
    selector({
      connectionStatus: ha.connectionStatus,
      connection: {
        // Never resolves: the scene stays « Lancement… » for the test.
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

import { ScenesCard } from "./ScenesCard";
import { AutomationsCard } from "./AutomationsCard";
import { usePendingStore } from "../state/pending";

const scene = (n: number, label = `Scène ${n}`): SceneRef => ({
  entityId: `scene.s${n}`,
  label,
  icon: "moon",
  description: `Fait ${n}`,
});
const automation = (n: number, label = `Auto ${n}`): AutomationRef => ({
  entityId: `automation.a${n}`,
  label,
  icon: "plane",
  description: `Règle ${n}`,
});

function renderAt(ui: React.ReactNode) {
  return render(
    <MemoryRouter initialEntries={["/"]}>
      <Routes>
        <Route path="/" element={ui} />
        <Route path="/automatisations" element={<p>PAGE AUTOMATISATIONS</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  ha.connectionStatus = "connected";
  ha.states = {};
  ha.attrs = {};
  ha.svc = {};
  ha.sent = [];
  ha.scenes = [];
  ha.automations = [];
  usePendingStore.setState({ byId: {} });
});
afterEach(() => vi.useRealTimers());

describe("ScenesCard (Story 13.3, AC 3, 4, 11)", () => {
  it("is absent while no scene is configured", () => {
    const { container } = renderAt(<ScenesCard />);
    expect(container.innerHTML).toBe("");
  });

  it("shows at most six scenes, in the config's order", () => {
    ha.scenes = [1, 2, 3, 4, 5, 6, 7].map((n) => scene(n));
    for (const s of ha.scenes) ha.states[s.entityId] = "scening";
    renderAt(<ScenesCard />);
    const names = screen
      .getAllByRole("button")
      .map((b) => b.getAttribute("aria-label"));
    expect(names).toEqual(
      [1, 2, 3, 4, 5, 6].map((n) => `Lancer la scène Scène ${n}`),
    );
  });

  it("a tap reads « Lancement… » in words and announces it through a stable status", () => {
    ha.scenes = [scene(1, "Bonne nuit")];
    ha.states["scene.s1"] = "2026-11-28T22:00:00Z";
    renderAt(<ScenesCard />);
    const status = screen.getByRole("status");
    expect(status.textContent).toBe(""); // present from the first render
    fireEvent.click(screen.getByRole("button", { name: /Bonne nuit/ }));
    expect(screen.getByText("Lancement…")).toBeTruthy();
    expect(
      screen.getByRole("button", {
        name: "Lancer la scène Bonne nuit, lancement…",
      }),
    ).toBeTruthy();
    expect(screen.getByRole("status")).toBe(status);
    expect(status.textContent).toBe("Bonne nuit : Lancement…");
  });

  it("an unavailable scene is disabled, with « Indisponible » in words", () => {
    ha.scenes = [scene(1, "Bonne nuit")];
    ha.states["scene.s1"] = "unavailable";
    renderAt(<ScenesCard />);
    const button = screen.getByRole("button", { name: /Bonne nuit/ });
    expect(button).toBeDisabled();
    expect(screen.getByText("Indisponible")).toBeTruthy();
  });
});

describe("AutomationsCard (Story 13.3, AC 5, 6, 11)", () => {
  const turnOn = vi.fn();
  const turnOff = vi.fn();
  beforeEach(() => {
    turnOn.mockReset();
    turnOff.mockReset();
  });
  const configure = (n: number) => {
    ha.automations = Array.from({ length: n }, (_, i) => automation(i + 1));
    for (const a of ha.automations) {
      ha.states[a.entityId] = "on";
      ha.svc[a.entityId] = { turnOn, turnOff };
    }
  };

  it("is absent while no automation is configured", () => {
    const { container } = renderAt(<AutomationsCard />);
    expect(container.innerHTML).toBe("");
  });

  it("shows at most three rows on the home, and « Tout voir › » opens the page", () => {
    configure(5);
    renderAt(<AutomationsCard />);
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "Tout voir ›" }));
    expect(screen.getByText("PAGE AUTOMATISATIONS")).toBeTruthy();
  });

  it("names the state and the gesture; a tap suspends at once (optimistic)", () => {
    configure(1);
    ha.automations = [automation(1, "Mode vacances")];
    renderAt(<AutomationsCard />);
    const pill = screen.getByRole("button", {
      name: "Mode vacances : active. Suspendre",
    });
    expect(pill.textContent).toBe("Active");
    fireEvent.click(pill);
    expect(turnOff).toHaveBeenCalledTimes(1);
    expect(turnOn).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", {
        name: "Mode vacances : suspendue. Réactiver",
      }).textContent,
    ).toBe("Suspendue");
  });

  it("a suspended automation resumes with turn_on", () => {
    configure(1);
    ha.states["automation.a1"] = "off";
    renderAt(<AutomationsCard />);
    fireEvent.click(screen.getByRole("button", { name: /Réactiver$/ }));
    expect(turnOn).toHaveBeenCalledTimes(1);
  });

  it("reverts and reads « Échec » when HA does not confirm within 5 s", () => {
    vi.useFakeTimers();
    configure(1);
    renderAt(<AutomationsCard />);
    fireEvent.click(screen.getByRole("button", { name: /Suspendre$/ }));
    act(() => vi.advanceTimersByTime(5000));
    expect(screen.getByRole("button", { name: /Suspendre$/ }).textContent).toBe(
      "Active",
    );
    expect(screen.getByText("Échec")).toBeTruthy();
  });

  it("shows the last run (D3), or « Jamais déclenchée »", () => {
    configure(2);
    ha.attrs["automation.a1"] = { last_triggered: new Date().toISOString() };
    renderAt(<AutomationsCard />);
    expect(screen.getByText(/^Dernière : \d\d:\d\d$/)).toBeTruthy();
    expect(screen.getByText("Jamais déclenchée")).toBeTruthy();
  });

  it.each([
    ["the socket is lost", () => (ha.connectionStatus = "disconnected")],
    ["it is unavailable", () => (ha.states["automation.a1"] = "unavailable")],
    ["it is missing", () => delete ha.states["automation.a1"]],
  ])("disables the pill with « Indisponible » when %s", (_, setup) => {
    configure(1);
    setup();
    renderAt(<AutomationsCard />);
    const pill = screen.getByRole("button", { name: "Auto 1 : indisponible" });
    expect(pill).toBeDisabled();
    expect(pill.textContent).toBe("Indisponible");
  });
});
