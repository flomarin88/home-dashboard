import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";

const ha = vi.hoisted(() => ({
  connectionStatus: "connected" as string,
  states: {} as Record<string, string | undefined>,
  sent: [] as Record<string, unknown>[],
}));

vi.mock("@hakit/core", () => {
  const store = () => ({
    connectionStatus: ha.connectionStatus,
    entities: Object.fromEntries(
      Object.entries(ha.states)
        .filter(([, s]) => s !== undefined)
        .map(([id, state]) => [id, { entity_id: id, state, attributes: {} }]),
    ),
    connection: {
      sendMessagePromise: (msg: Record<string, unknown>) => {
        ha.sent.push(msg);
        return Promise.resolve();
      },
    },
  });
  const useHass = (selector: (s: ReturnType<typeof store>) => unknown) =>
    selector(store());
  useHass.getState = store;
  return { useHass };
});

import { useLightsGroup } from "./useLightsGroup";
import { usePendingStore } from "../state/pending";
import { useUndoStore } from "../state/undo";
import type { EntityEntry } from "../entities";

const light = (id: string): EntityEntry => ({
  entityId: `light.${id}`,
  room: "salon",
  domain: "light",
  service: "light.toggle",
  label: id,
  floor: "rdc",
  kid: false,
});
const A = light("a");
const B = light("b");
const C = light("c");
const ALL = [A, B, C];

beforeEach(() => {
  vi.useFakeTimers();
  ha.connectionStatus = "connected";
  ha.sent = [];
  ha.states = {
    "light.a": "on",
    "light.b": "off",
    "light.c": "on",
  };
  usePendingStore.setState({ byId: {} });
  useUndoStore.setState({ queue: [] });
});
afterEach(() => vi.useRealTimers());

describe("useLightsGroup (Story 13.4, AC 2, 3)", () => {
  it("counts the lights that are on", () => {
    const { result } = renderHook(() => useLightsGroup(ALL));
    expect(result.current.litCount).toBe(2);
    expect(result.current.allStale).toBe(false);
  });

  it("counts the pending intent, not only the confirmed state", () => {
    usePendingStore.getState().setPending("light.b", "on", 5000);
    usePendingStore.getState().setPending("light.a", "off", 5000);
    const { result } = renderHook(() => useLightsGroup(ALL));
    expect(result.current.litCount).toBe(2); // b (pending on) + c
  });

  it("turns off ONLY the lights that are on, in ONE call, intents written first", () => {
    const { result } = renderHook(() => useLightsGroup(ALL));
    act(() => result.current.turnOff("Lumières éteintes"));
    expect(ha.sent).toEqual([
      {
        type: "call_service",
        domain: "light",
        service: "turn_off",
        target: { entity_id: ["light.a", "light.c"] },
      },
    ]);
    const byId = usePendingStore.getState().byId;
    expect(Object.keys(byId).sort()).toEqual(["light.a", "light.c"]);
    expect(byId["light.a"].target).toBe("off");
    expect(result.current.litCount).toBe(0); // optimistic, at once
  });

  it("offers an undo that turns back on only what the action turned off", () => {
    const { result, rerender } = renderHook(() => useLightsGroup(ALL));
    act(() => result.current.turnOff("Lumières éteintes"));
    // HA confirms the « off » before the undo is tapped.
    ha.states["light.a"] = "off";
    ha.states["light.c"] = "off";
    rerender();
    const queue = useUndoStore.getState().queue;
    expect(queue.map((u) => u.label)).toEqual(["Lumières éteintes"]);
    act(() => useUndoStore.getState().runUndo(queue[0].id));
    expect(ha.sent[1]).toEqual({
      type: "call_service",
      domain: "light",
      service: "turn_on",
      target: { entity_id: ["light.a", "light.c"] },
    });
    expect(usePendingStore.getState().byId["light.a"].target).toBe("on");
    expect(usePendingStore.getState().byId["light.b"]).toBeUndefined();
  });

  it("offers the undo even with a single light (D4)", () => {
    const { result } = renderHook(() => useLightsGroup([A]));
    act(() => result.current.turnOff("Lumières éteintes"));
    expect(useUndoStore.getState().queue).toHaveLength(1);
  });

  it("the undo does nothing if the socket is lost at tap time", () => {
    const { result } = renderHook(() => useLightsGroup(ALL));
    act(() => result.current.turnOff("Lumières éteintes"));
    ha.connectionStatus = "disconnected";
    act(() => useUndoStore.getState().runUndo());
    expect(ha.sent).toHaveLength(1);
  });

  it("ignores an unavailable light", () => {
    ha.states["light.c"] = "unavailable";
    const { result } = renderHook(() => useLightsGroup(ALL));
    expect(result.current.litCount).toBe(1);
    act(() => result.current.turnOff("x"));
    expect(ha.sent[0].target).toEqual({ entity_id: ["light.a"] });
  });

  it("does nothing when everything is off", () => {
    ha.states = { "light.a": "off", "light.b": "off", "light.c": "off" };
    const { result } = renderHook(() => useLightsGroup(ALL));
    act(() => result.current.turnOff("x"));
    expect(ha.sent).toHaveLength(0);
    expect(useUndoStore.getState().queue).toHaveLength(0);
  });

  it("socket lost: everything stale, nothing sent", () => {
    ha.connectionStatus = "disconnected";
    const { result } = renderHook(() => useLightsGroup(ALL));
    expect(result.current.allStale).toBe(true);
    expect(result.current.litCount).toBe(0);
    act(() => result.current.turnOff("x"));
    expect(ha.sent).toHaveLength(0);
  });

  it("with no card mounted (the home), a confirmed intent is cleared: a later wall switch shows (review P1)", () => {
    const { result, rerender } = renderHook(() => useLightsGroup(ALL));
    act(() => result.current.turnOff("x"));
    // HA confirms.
    ha.states["light.a"] = "off";
    ha.states["light.c"] = "off";
    rerender();
    expect(usePendingStore.getState().byId).toEqual({});
    // Someone turns the Bureau on at the wall.
    ha.states["light.a"] = "on";
    rerender();
    expect(result.current.litCount).toBe(1);
  });

  it("an intent HA never confirms stops counting once it expires (review P1)", () => {
    const { result } = renderHook(() => useLightsGroup(ALL));
    act(() => result.current.turnOff("x"));
    expect(result.current.litCount).toBe(0);
    act(() => vi.advanceTimersByTime(5001));
    expect(result.current.litCount).toBe(2); // back to the confirmed state
    // …and « Tout éteindre » targets them again.
    act(() => result.current.turnOff("x"));
    expect(ha.sent).toHaveLength(2);
  });

  it("a missing light counts as stale", () => {
    delete ha.states["light.b"];
    ha.states["light.a"] = "unavailable";
    ha.states["light.c"] = "unavailable";
    const { result } = renderHook(() => useLightsGroup(ALL));
    expect(result.current.allStale).toBe(true);
  });
});
