import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useEntity, useHass } from "@hakit/core";
import type { EntityName } from "@hakit/core";
import type { SceneRef } from "../entities";
import { offerUndo, useUndoStore } from "../state/undo";

/**
 * The HA scene that holds the « before » snapshot (D2 of 13.3). Fixed and
 * unique to the kiosk: each launch overwrites it. HA keeps it in memory only —
 * it disappears on an HA restart, which is intended.
 */
export const SNAPSHOT_SCENE_ID = "kiosque_avant_scene";

/**
 * The undo offer that re-applies the CURRENT snapshot. One snapshot scene is
 * shared by every launch, so a new snapshot makes the previous « Annuler »
 * wrong (it would restore the newer photo): it is withdrawn as soon as a new
 * snapshot is sent (review 13.3, P2-1).
 */
let snapshotUndoId: number | null = null;

/** How long « Lancée » / « Échec » stays on the button. */
const FEEDBACK_MS = 2000;

export type ScenePhase = "idle" | "sending" | "done" | "failed";

/**
 * useScene (Story 13.3, FR-H2, AC 4) — launches one scene or script. AD-4: the
 * app calls HA services and nothing else; the scene logic stays in HA.
 *
 * Undo (D2, ratified 2026-11-29): before a `scene.*`, HA photographs the
 * entities the scene touches (`scene.create` + `snapshot_entities`); « Annuler »
 * re-applies that photo. The snapshot MUST be finished before the launch — HA
 * handles websocket messages concurrently, so firing both at once may
 * photograph the state AFTER the scene. `@hakit` services return `void` without
 * `returnResponse` (and `scene.create` refuses `return_response`), so both calls
 * go through `connection.sendMessagePromise`, which resolves on HA's result.
 *
 * No undo for a script (no entity list to photograph), for a scene without
 * `attributes.entity_id` (e.g. some integration scenes), or when the snapshot
 * failed: the scene still launches — the tap's intent — and the button says
 * « Lancée », but no toast promises an undo that would do nothing.
 *
 * The sending phase is ephemeral UI state (AD-1): a scene has no stable target
 * state to converge to, so it does not go through the pending layer.
 */
export function useScene(ref: SceneRef) {
  const entity = useEntity(ref.entityId as EntityName, {
    returnNullIfNotFound: true,
  });
  const connected = useHass((s) => s.connectionStatus) === "connected";
  const connection = useHass((s) => s.connection);
  const [phase, setPhase] = useState<ScenePhase>("idle");
  const busy = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clearTimeout(timer.current);
    };
  }, []);

  const unavailable =
    !connected || !connection || !entity || entity.state === "unavailable";
  const isScene = ref.entityId.startsWith("scene.");
  const raw = entity?.attributes.entity_id;
  const snapshotIds = useMemo(
    () =>
      Array.isArray(raw)
        ? raw.filter((x): x is string => typeof x === "string")
        : [],
    [raw],
  );

  const run = useCallback(() => {
    if (busy.current || unavailable || !connection) return;
    busy.current = true;
    clearTimeout(timer.current);
    setPhase("sending");
    const call = (msg: Record<string, unknown>) =>
      connection.sendMessagePromise({ type: "call_service", ...msg });

    void (async () => {
      let undoable = false;
      if (isScene && snapshotIds.length > 0) {
        if (snapshotUndoId != null) {
          useUndoStore.getState().dismiss(snapshotUndoId);
          snapshotUndoId = null;
        }
        try {
          await call({
            domain: "scene",
            service: "create",
            service_data: {
              scene_id: SNAPSHOT_SCENE_ID,
              snapshot_entities: snapshotIds,
            },
          });
          undoable = true;
        } catch (err) {
          console.warn("scene: snapshot failed, launching without undo", err);
        }
      }
      let ok = true;
      try {
        await call({
          domain: isScene ? "scene" : "script",
          service: "turn_on",
          target: { entity_id: ref.entityId },
        });
      } catch (err) {
        ok = false;
        console.warn("scene: launch failed", err);
      }
      busy.current = false;
      if (ok && undoable)
        snapshotUndoId = offerUndo(`${ref.label} lancée`, () => {
          void call({
            domain: "scene",
            service: "turn_on",
            target: { entity_id: `scene.${SNAPSHOT_SCENE_ID}` },
          }).catch((err) => console.warn("scene: undo failed", err));
        });
      if (!mounted.current) return;
      setPhase(ok ? "done" : "failed");
      timer.current = setTimeout(() => setPhase("idle"), FEEDBACK_MS);
    })();
  }, [unavailable, connection, isScene, snapshotIds, ref]);

  return { phase, unavailable, run };
}
