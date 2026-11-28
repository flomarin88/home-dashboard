import { useEffect, useId, useState } from "react";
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
import { parseBattery } from "./vacuum-status";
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
 * VoiceOver: the button's name is composed (`aria-labelledby`) from hidden
 * sentences — « Extérieur — Entrée : Calme · 08:12, Batterie 87 % ; Jardin :
 * Personne détectée, Batterie 92 % — ouvrir les caméras » — so the states are
 * read, not just the destination (Florian, 2026-11-28).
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
  const id = useId();
  if (cameras.length === 0) return null;
  const rowId = (i: number) => `${id}-row${i}`;
  const labelledBy = [
    `${id}-title`,
    ...cameras.map((_, i) => rowId(i)),
    `${id}-action`,
  ].join(" ");

  return (
    <button
      type="button"
      onClick={() => navigate("/cameras")}
      aria-labelledby={labelledBy}
      data-testid="outdoor-card"
      className="block w-full flex-none text-left"
    >
      <span id={`${id}-title`} className="sr-only">
        {lost ? "Extérieur, Hors ligne —" : "Extérieur —"}
      </span>
      <span id={`${id}-action`} className="sr-only">
        — ouvrir les caméras
      </span>
      <SectionCard
        title="Extérieur ›"
        icon={<CameraIcon />}
        stale={lost}
        right={lost ? <OfflinePill /> : undefined}
      >
        <ul className="flex flex-col gap-1">
          {cameras.map((c, i) => (
            <CameraRow
              key={c.cameraEntityId}
              camera={c}
              connected={connected}
              now={now}
              spokenId={rowId(i)}
              last={i === cameras.length - 1}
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
  spokenId,
  last,
}: {
  camera: CameraRef;
  connected: boolean;
  now: Date;
  /** Id of the hidden sentence the card's button name is built from. */
  spokenId: string;
  last: boolean;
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
  const battery = parseBattery(
    useEntityValue(camera.batteryEntityId as EntityName).value,
  );
  const spoken = spokenRow(
    camera.label,
    state.kind === "loading" ? null : label,
    state.kind === "loading" || state.kind === "unavailable" ? null : battery,
  );

  return (
    <li
      className={`flex min-h-[32px] items-center gap-2 text-label ${muted ? "text-stale-text" : "text-text"}`}
    >
      <span id={spokenId} className="sr-only">
        {last ? spoken : `${spoken} ;`}
      </span>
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

/** « Entrée : Calme · 08:12, Batterie 87 % » — what VoiceOver reads for a row. */
function spokenRow(
  name: string,
  state: string | null,
  battery: number | null,
): string {
  const parts = [
    state,
    battery == null ? null : `Batterie ${battery} %`,
  ].filter((p): p is string => p != null);
  return parts.length ? `${name} : ${parts.join(", ")}` : name;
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
