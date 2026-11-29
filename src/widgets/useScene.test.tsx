import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";

const ha = vi.hoisted(() => ({
  connectionStatus: "connected" as string,
  states: {} as Record<string, string | undefined>,
  attrs: {} as Record<string, Record<string, unknown>>,
  /** Every websocket message, in send order, with its own resolver. */
  sent: [] as {
    msg: Record<string, unknown>;
    resolve: () => void;
    reject: (e: Error) => void;
  }[],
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
    };
  },
  useHass: (
    selector: (s: { connectionStatus: string; connection: unknown }) => unknown,
  ) =>
    selector({
      connectionStatus: ha.connectionStatus,
      connection: {
        sendMessagePromise: (msg: Record<string, unknown>) =>
          new Promise<void>((resolve, reject) => {
            ha.sent.push({ msg, resolve, reject });
          }),
      },
    }),
}));

import { useScene, SNAPSHOT_SCENE_ID } from "./useScene";
import { useUndoStore } from "../state/undo";
import type { SceneRef } from "../entities";

const NIGHT: SceneRef = {
  entityId: "scene.bonne_nuit",
  label: "Bonne nuit",
  icon: "moon",
  description: "Volets fermés",
};
const LEAVE: SceneRef = {
  entityId: "script.je_pars",
  label: "Je pars",
  icon: "door",
  description: "Tout éteint",
};

/** Let the awaited promise chain run. */
const flush = () => act(async () => {});

beforeEach(() => {
  vi.useFakeTimers();
  ha.connectionStatus = "connected";
  ha.sent = [];
  ha.states = {
    [NIGHT.entityId]: "2026-11-28T22:00:00Z",
    [LEAVE.entityId]: "off",
  };
  ha.attrs = {
    [NIGHT.entityId]: { entity_id: ["light.salon", "cover.salon"] },
  };
  useUndoStore.setState({ queue: [] });
});
afterEach(() => vi.useRealTimers());

describe("useScene (Story 13.3, AC 4, D2)", () => {
  it("snapshots the scene's entities FIRST, and launches only once HA confirmed the snapshot", async () => {
    const { result } = renderHook(() => useScene(NIGHT));
    act(() => result.current.run());
    expect(result.current.phase).toBe("sending");
    // Only the snapshot is on the wire: the launch waits for its result.
    expect(ha.sent.map((s) => s.msg)).toEqual([
      {
        type: "call_service",
        domain: "scene",
        service: "create",
        service_data: {
          scene_id: SNAPSHOT_SCENE_ID,
          snapshot_entities: ["light.salon", "cover.salon"],
        },
      },
    ]);
    ha.sent[0].resolve();
    await flush();
    expect(ha.sent[1].msg).toEqual({
      type: "call_service",
      domain: "scene",
      service: "turn_on",
      target: { entity_id: "scene.bonne_nuit" },
    });
    expect(result.current.phase).toBe("sending");
    ha.sent[1].resolve();
    await flush();
    expect(result.current.phase).toBe("done");
  });

  it("offers « Bonne nuit lancée » whose undo re-applies the snapshot", async () => {
    const { result } = renderHook(() => useScene(NIGHT));
    act(() => result.current.run());
    ha.sent[0].resolve();
    await flush();
    expect(useUndoStore.getState().queue).toHaveLength(0); // not before launch
    ha.sent[1].resolve();
    await flush();
    const queue = useUndoStore.getState().queue;
    expect(queue).toHaveLength(1);
    expect(queue[0].label).toBe("Bonne nuit lancée");
    act(() => useUndoStore.getState().runUndo(queue[0].id));
    expect(ha.sent[2].msg).toEqual({
      type: "call_service",
      domain: "scene",
      service: "turn_on",
      target: { entity_id: `scene.${SNAPSHOT_SCENE_ID}` },
    });
  });

  it("a new snapshot withdraws the previous « Annuler » (one shared snapshot scene)", async () => {
    const { result } = renderHook(() => useScene(NIGHT));
    act(() => result.current.run());
    ha.sent[0].resolve();
    await flush();
    ha.sent[1].resolve();
    await flush();
    expect(useUndoStore.getState().queue.map((u) => u.label)).toEqual([
      "Bonne nuit lancée",
    ]);
    act(() => vi.advanceTimersByTime(2000)); // back to idle, toast still up
    act(() => result.current.run());
    // The old offer is gone the moment the new photo is taken.
    expect(useUndoStore.getState().queue).toHaveLength(0);
    ha.sent[2].resolve();
    await flush();
    ha.sent[3].resolve();
    await flush();
    expect(useUndoStore.getState().queue).toHaveLength(1);
  });

  it("a never-activated scene (state « unknown ») is available", () => {
    ha.states[NIGHT.entityId] = "unknown";
    const { result } = renderHook(() => useScene(NIGHT));
    expect(result.current.unavailable).toBe(false);
  });

  it("ignores a second tap while sending (one call only)", async () => {
    const { result } = renderHook(() => useScene(NIGHT));
    act(() => result.current.run());
    act(() => result.current.run());
    expect(ha.sent).toHaveLength(1);
    ha.sent[0].resolve();
    await flush();
    act(() => result.current.run());
    expect(ha.sent).toHaveLength(2);
  });

  it("goes back to idle ~2 s after « Lancée »", async () => {
    const { result } = renderHook(() => useScene(NIGHT));
    act(() => result.current.run());
    ha.sent[0].resolve();
    await flush();
    ha.sent[1].resolve();
    await flush();
    expect(result.current.phase).toBe("done");
    act(() => vi.advanceTimersByTime(1999));
    expect(result.current.phase).toBe("done");
    act(() => vi.advanceTimersByTime(1));
    expect(result.current.phase).toBe("idle");
  });

  it("a script launches directly, with no snapshot and no undo", async () => {
    const { result } = renderHook(() => useScene(LEAVE));
    act(() => result.current.run());
    expect(ha.sent.map((s) => s.msg)).toEqual([
      {
        type: "call_service",
        domain: "script",
        service: "turn_on",
        target: { entity_id: "script.je_pars" },
      },
    ]);
    ha.sent[0].resolve();
    await flush();
    expect(result.current.phase).toBe("done");
    expect(useUndoStore.getState().queue).toHaveLength(0);
  });

  it("a scene without attributes.entity_id launches with no undo (nothing to snapshot)", async () => {
    ha.attrs = {};
    const { result } = renderHook(() => useScene(NIGHT));
    act(() => result.current.run());
    expect(ha.sent[0].msg.service).toBe("turn_on");
    ha.sent[0].resolve();
    await flush();
    expect(useUndoStore.getState().queue).toHaveLength(0);
  });

  it("a failed snapshot still launches the scene, without an undo", async () => {
    const { result } = renderHook(() => useScene(NIGHT));
    act(() => result.current.run());
    ha.sent[0].reject(new Error("boom"));
    await flush();
    expect(ha.sent[1].msg.service).toBe("turn_on");
    ha.sent[1].resolve();
    await flush();
    expect(result.current.phase).toBe("done");
    expect(useUndoStore.getState().queue).toHaveLength(0);
  });

  it("a failed launch reads « failed », offers no undo, then returns to idle", async () => {
    const { result } = renderHook(() => useScene(NIGHT));
    act(() => result.current.run());
    ha.sent[0].resolve();
    await flush();
    ha.sent[1].reject(new Error("boom"));
    await flush();
    expect(result.current.phase).toBe("failed");
    expect(useUndoStore.getState().queue).toHaveLength(0);
    act(() => vi.advanceTimersByTime(2000));
    expect(result.current.phase).toBe("idle");
  });

  it.each([
    ["the socket is lost", () => (ha.connectionStatus = "disconnected")],
    [
      "the entity is unavailable",
      () => (ha.states[NIGHT.entityId] = "unavailable"),
    ],
    ["the entity is missing", () => delete ha.states[NIGHT.entityId]],
  ])("is unavailable and sends nothing when %s", (_, setup) => {
    setup();
    const { result } = renderHook(() => useScene(NIGHT));
    expect(result.current.unavailable).toBe(true);
    act(() => result.current.run());
    expect(ha.sent).toHaveLength(0);
  });

  it("clears its timer on unmount (no state update after)", async () => {
    const { result, unmount } = renderHook(() => useScene(NIGHT));
    act(() => result.current.run());
    ha.sent[0].resolve();
    await flush();
    ha.sent[1].resolve();
    await flush();
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
