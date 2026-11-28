import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useHass, useHistory } from "@hakit/core";
import type { EntityName } from "@hakit/core";
import { camerasConfig, type CameraRef } from "../entities";
import { useEntityValue } from "../hakit/useEntityValue";
import { SectionCard } from "../ui/SectionCard";
import { CameraIcon } from "../ui/SectionIcons";
import { BatteryPill } from "../ui/BatteryPill";
import { OfflinePill } from "../ui/OfflinePill";
import { Skeleton } from "../ui/Skeleton";
import {
  cameraRowState,
  cameraStateLabel,
  type CameraRowState,
} from "./camera-state";

/** Enough to catch the start of every passage since midnight. */
const PASSAGE_HISTORY_HOURS = 24;

/**
 * OutdoorCard — the home's « Extérieur » card (Story 4.2, UX-DR39): one row per
 * camera with its name, its state in words (« Calme · 08:12 », « Personne
 * détectée », « Indisponible ») and its battery. The whole card is ONE button
 * to `/cameras`.
 *
 * NO IMAGE, by construction (battery): this card reads HA sensors only —
 * camera state, person detector, battery — none of which wakes a camera. No
 * camera media hook, proxy URL, entity picture, image or video element here
 * (tested, and checked by `rg` in the story's validation).
 *
 * Hidden when no camera is mapped (epic 13: a card without a source stays out).
 */
export function OutdoorCard() {
  const { cameras } = camerasConfig();
  const navigate = useNavigate();
  const status = useHass((s) => s.connectionStatus);
  const connected = status === "connected";
  // « Hors ligne » means the socket was LOST: not the first connection
  // (`pending`), where the rows show skeletons (review P2-6).
  const lost = !connected && status !== "pending";
  const now = useMinute();
  if (cameras.length === 0) return null;

  return (
    <button
      type="button"
      onClick={() => navigate("/cameras")}
      aria-label="Extérieur — ouvrir les caméras"
      className="block w-full flex-none text-left"
    >
      <SectionCard
        title="Extérieur ›"
        icon={<CameraIcon />}
        stale={lost}
        right={lost ? <OfflinePill /> : undefined}
      >
        <ul className="flex flex-col gap-1">
          {cameras.map((c) => (
            <CameraRow
              key={c.cameraEntityId}
              camera={c}
              connected={connected}
              now={now}
            />
          ))}
        </ul>
      </SectionCard>
    </button>
  );
}

function CameraRow({
  camera,
  connected,
  now,
}: {
  camera: CameraRef;
  connected: boolean;
  now: Date;
}) {
  const cam = useEntityValue(camera.cameraEntityId as EntityName);
  const person = useEntityValue(camera.personEntityId as EntityName);
  const history = useHistory(camera.personEntityId as EntityName, {
    hoursToShow: PASSAGE_HISTORY_HOURS,
  }).entityHistory;
  const state = cameraRowState({
    connected,
    camera: cam,
    person,
    history,
    now,
  });
  const label = cameraStateLabel(state);
  const muted = state.kind === "stale" || state.kind === "unavailable";

  return (
    <li
      className={`flex min-h-[32px] items-center gap-2 text-label ${muted ? "text-stale-text" : "text-text"}`}
    >
      <span className="shrink-0 text-text-muted">
        <CameraIcon size={16} />
      </span>
      <span className="min-w-0 flex-1 truncate font-semibold">
        {camera.label}
      </span>
      {state.kind === "loading" ? (
        <Skeleton className="h-3 w-24" />
      ) : (
        <>
          {label ? (
            <span className={`shrink-0 text-meta ${stateClass(state)}`}>
              {label}
            </span>
          ) : null}
          {state.kind === "unavailable" ? null : (
            <BatteryPill entityId={camera.batteryEntityId} />
          )}
        </>
      )}
    </li>
  );
}

/** Colour only reinforces the words (UX-DR14). */
function stateClass(state: CameraRowState): string {
  switch (state.kind) {
    case "detected":
      return "font-semibold text-security-alert";
    case "calm":
      return "text-security-ok";
    default:
      return "text-stale-text";
  }
}

/**
 * Re-render once a minute so « today » rolls over at midnight: without it, a
 * quiet card would keep showing yesterday's « Calme · 08:12 » all night.
 */
function useMinute(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);
  return now;
}
