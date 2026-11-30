import { useCallback, useEffect, useReducer } from "react";
import { useHass } from "@hakit/core";
import type { EntityEntry } from "../entities";
import { usePendingStore, type PendingEntry } from "../state/pending";
import { offerUndo } from "../state/undo";
import { lightModel } from "../state/control-model";
import { isStale } from "../hakit/stale";

/**
 * The intent that still overrides the confirmed state: an expired one has
 * failed (or was never confirmed) and no longer counts — with no card mounted
 * (the home screen) nobody else would ever drop it (review 13.4, P1).
 */
function liveIntent(entry: PendingEntry | undefined, now: number): unknown {
  return entry && entry.expiresAt > now ? entry.target : undefined;
}

/** The light ids that are displayed « on » and commandable right now. */
function litIds(
  ids: readonly string[],
  states: readonly (string | undefined)[],
  connected: boolean,
): string[] {
  const pending = usePendingStore.getState().byId;
  const now = Date.now();
  return ids.filter((id, i) => {
    if (isStale(states[i], connected)) return false;
    return (liveIntent(pending[id], now) ?? states[i]) === "on";
  });
}

/** One `light.<service>` call on a list of lights, rejection logged. */
function callLights(service: "turn_on" | "turn_off", ids: readonly string[]) {
  const { connection } = useHass.getState();
  void connection
    ?.sendMessagePromise({
      type: "call_service",
      domain: "light",
      service,
      target: { entity_id: [...ids] },
    })
    .catch((err: unknown) => console.warn(`lights: ${service} failed`, err));
}

/**
 * useLightsGroup (Story 13.4, FR-H4, AC 2, 3, 5) — the group command of the
 * lights summary tile, the page header and the « Tout l'étage » cell: how many
 * are on, and « éteindre » for all of them. The master the 2.3 deferred until
 * the house had more than one light — built on the config now (D4).
 *
 * The count reads the DISPLAYED state: HA's confirmed state, overridden by the
 * shared pending intent (AD-11), so the tile reads « Tout est éteint » the
 * moment « Tout éteindre » is tapped, not ~300 ms later.
 *
 * `turnOff`: one intent `off` per light that is on, written to the pending
 * layer BEFORE the call (every card flips at once and, if HA does not follow,
 * its own `useOptimisticControl` timer reverts it and reads « Échec » — the
 * shared-entity divergence of 2.3 is settled by the shared store), then ONE
 * `light.turn_off` on that list (never `toggle`: explicit targets converge).
 * Undo (NFR6, D4): turns back on exactly those lights — HA restores their last
 * brightness. The closure reads the connection when the toast is TAPPED, not
 * when it is offered: the toast lives above the connection gate (2.3, trap 2).
 * A client-side, ~7 s snapshot — no HA scene (AD-4).
 */
export function useLightsGroup(entries: readonly EntityEntry[]) {
  const ids = entries.map((e) => e.entityId);
  const connected = useHass((s) => s.connectionStatus) === "connected";
  // One string per render: a stable value for the selector, whatever entity
  // of the house changed (a new `entities` object on every HA update).
  const joined = useHass((s) =>
    ids.map((id) => s.entities[id]?.state ?? "\u0000").join("\u0001"),
  );
  const states = joined
    .split("\u0001")
    .map((s) => (s === "\u0000" ? undefined : s));
  const pending = usePendingStore((s) => s.byId);
  const [, tick] = useReducer((n: number) => n + 1, 0);
  const now = Date.now();

  const allStale = states.every((s) => isStale(s, connected));
  const litCount = ids.filter((id, i) => {
    if (isStale(states[i], connected)) return false;
    return (liveIntent(pending[id], now) ?? states[i]) === "on";
  }).length;

  // The group owns the intents it writes (review 13.4, P1): once HA confirms
  // one, drop it — on the home no `useOptimisticControl` is mounted to do it,
  // and a leftover « off » would hide a light turned on at the wall (and read
  // « Échec » on the card when `/lumieres` opens). A card that is mounted does
  // the same; whoever clears first, the result is identical.
  useEffect(() => {
    const { clearPending } = usePendingStore.getState();
    ids.forEach((id, i) => {
      const entry = pending[id];
      if (entry && states[i] != null && entry.target === states[i])
        clearPending(id);
    });
  });

  // Re-render when the next live intent expires, so the count falls back to
  // the confirmed state even if HA never sends anything.
  const nextExpiry = Math.min(
    ...ids.map((id) => {
      const e = pending[id]?.expiresAt;
      return e != null && e > now ? e : Infinity;
    }),
  );
  useEffect(() => {
    if (!Number.isFinite(nextExpiry)) return;
    const timer = setTimeout(tick, Math.max(0, nextExpiry - Date.now()) + 1);
    return () => clearTimeout(timer);
  }, [nextExpiry]);

  const turnOff = useCallback(
    (toastLabel: string) => {
      const live = useHass.getState();
      const liveConnected = live.connectionStatus === "connected";
      const liveStates = ids.map((id) => live.entities[id]?.state);
      const targets = litIds(ids, liveStates, liveConnected);
      if (targets.length === 0) return;
      const { setPending } = usePendingStore.getState();
      for (const id of targets) setPending(id, "off", lightModel.timeoutMs);
      callLights("turn_off", targets);
      offerUndo(toastLabel, () => {
        if (useHass.getState().connectionStatus !== "connected") return;
        const { setPending: set } = usePendingStore.getState();
        for (const id of targets) set(id, "on", lightModel.timeoutMs);
        callLights("turn_on", targets);
      });
    },
    // `ids` is static config: its joined form is a stable dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ids.join(",")],
  );

  return { litCount, allStale, turnOff };
}
