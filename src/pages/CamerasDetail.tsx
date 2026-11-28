import { useCallback, useEffect, useState } from "react";
import { useCamera, useEntity, useHass } from "@hakit/core";
import type { EntityName } from "@hakit/core";
import { isConfigured } from "../hakit";
import { camerasConfig, type CameraRef } from "../entities";
import { useEntityValue } from "../hakit/useEntityValue";
import { formatSince } from "../hakit/stale";
import { CAMERA_LIVE_MAX_MS } from "../config";
import { PageHeader } from "../ui/PageHeader";
import { CameraIcon } from "../ui/SectionIcons";
import { BatteryPill } from "../ui/BatteryPill";
import { OfflinePill } from "../ui/OfflinePill";
import { Skeleton } from "../ui/Skeleton";
import { CameraLive } from "../widgets/CameraLive";

/**
 * /cameras (Story 4.2, AC 7-12) — the two outdoor cameras side by side, each
 * with ONE preview loaded when the page opens and the live view ON A TAP.
 *
 * Battery policy (FR8: no surface holds a stream open without a gesture):
 * - the preview: `useCamera(id, { stream: false })`, loaded once, never on a
 *   timer; « Nouvel aperçu » (one snapshot per tap) only after a failed live;
 * - one camera live at a time (`live` lives here, not in a global store);
 * - the live view is UNMOUNTED — which stops it — on « Arrêter », after
 *   `CAMERA_LIVE_MAX_MS` (countdown shown), when the screen goes to sleep
 *   (`visibilitychange`), and when the page is left.
 */
export function CamerasDetail() {
  const { cameras } = camerasConfig();
  if (!isConfigured || cameras.length === 0) {
    return (
      <div className="flex h-full flex-col gap-2">
        <CamerasHeader />
        <p className="text-meta text-text-muted">Caméras non configurées.</p>
      </div>
    );
  }
  return <CamerasDetailContent cameras={cameras} />;
}

function CamerasHeader() {
  return <PageHeader title="Caméras" icon={<CameraIcon size={20} />} />;
}

interface Live {
  readonly id: string;
  readonly startedAt: number;
  readonly playing: boolean;
}

/** Why a camera's last live view ended, when it did not end by « Arrêter ». */
type Notice = "failed" | "timeout";

export function CamerasDetailContent({
  cameras,
}: {
  cameras: readonly CameraRef[];
}) {
  const [live, setLive] = useState<Live | null>(null);
  const [notices, setNotices] = useState<Record<string, Notice>>({});
  const now = useSecondTick(live != null);

  const end = useCallback((id: string, notice?: Notice) => {
    setLive((cur) => (cur?.id === id ? null : cur));
    if (notice) setNotices((n) => ({ ...n, [id]: notice }));
  }, []);

  const start = (id: string) => {
    setNotices(({ [id]: _dropped, ...rest }) => rest);
    // Replacing `live` unmounts the other camera's live view: never two
    // cameras awake for one look (AC 11).
    setLive({ id, startedAt: Date.now(), playing: false });
  };

  const liveId = live?.id;
  const startedAt = live?.startedAt;
  useEffect(() => {
    if (liveId == null || startedAt == null) return;
    const t = setTimeout(
      () => end(liveId, "timeout"),
      CAMERA_LIVE_MAX_MS - (Date.now() - startedAt),
    );
    return () => clearTimeout(t);
  }, [liveId, startedAt, end]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden") setLive(null);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-grid-gap">
      <CamerasHeader />
      <div className="grid grid-cols-2 gap-grid-gap">
        {cameras.map((c) => (
          <CameraCard
            key={c.cameraEntityId}
            camera={c}
            live={live?.id === c.cameraEntityId ? live : null}
            notice={notices[c.cameraEntityId]}
            now={now}
            onStart={() => start(c.cameraEntityId)}
            onStop={() => end(c.cameraEntityId)}
            onPlaying={() =>
              setLive((cur) =>
                cur?.id === c.cameraEntityId ? { ...cur, playing: true } : cur,
              )
            }
            onFail={() => end(c.cameraEntityId, "failed")}
          />
        ))}
      </div>
    </div>
  );
}

interface CardProps {
  camera: CameraRef;
  live: Live | null;
  notice: Notice | undefined;
  now: number;
  onStart: () => void;
  onStop: () => void;
  onPlaying: () => void;
  onFail: () => void;
}

function CameraCard(props: CardProps) {
  const { camera } = props;
  const connected = useHass((s) => s.connectionStatus) === "connected";
  const cam = useEntityValue(camera.cameraEntityId as EntityName);
  // `useCamera` throws on an entity HA does not know (its internal
  // `useEntity` has no null fallback): mount the media only once it exists.
  const entity = useEntity(camera.cameraEntityId as EntityName, {
    returnNullIfNotFound: true,
  });

  return (
    <section className="flex flex-col gap-2.5 rounded-lg border border-card-border bg-card-fill p-4 shadow-card backdrop-blur-glass">
      <div className="flex items-center gap-2">
        <span className="shrink-0 text-text-muted">
          <CameraIcon size={16} />
        </span>
        <h2 className="min-w-0 flex-1 truncate text-title font-semibold">
          {camera.label}
        </h2>
        {connected ? null : <OfflinePill compact since={cam.since} />}
        <BatteryPill entityId={camera.batteryEntityId} />
      </div>
      {entity ? (
        <CameraBody
          {...props}
          canLive={connected && !cam.isStale}
          unavailable={cam.isStale}
        />
      ) : (
        <>
          <div className="relative aspect-video overflow-hidden rounded-md bg-tile-fill">
            {cam.loading ? (
              <Skeleton className="absolute inset-0 h-full w-full" />
            ) : (
              <Centered>Aperçu indisponible</Centered>
            )}
          </div>
          <StatusLine />
        </>
      )}
    </section>
  );
}

function CameraBody({
  camera,
  live,
  notice,
  now,
  onStart,
  onStop,
  onPlaying,
  onFail,
  canLive,
  unavailable,
}: CardProps & { canLive: boolean; unavailable: boolean }) {
  // `stream: false`: the preview must NEVER open a stream (piège 1).
  const { poster } = useCamera(camera.cameraEntityId as `camera.${string}`, {
    stream: false,
  });
  const [loadedAt, setLoadedAt] = useState<number | null>(null);
  const [imageFailed, setImageFailed] = useState(false);
  // hakit never clears `poster.error` after a later success: once the user
  // asked for a new snapshot, trust the new URL (the <img> onError still
  // catches a bad one) — else « Nouvel aperçu » would look dead (review P1-2).
  const [retried, setRetried] = useState(false);
  const showPreview = poster.url && (!poster.error || retried) && !imageFailed;
  // hakit starts `poster.loading` at true and never resets it when the camera
  // is unavailable (it skips the fetch): no endless skeleton (review P1-1).
  const posterLoading = poster.loading && !unavailable;
  const elapsed = live ? Math.max(0, now - live.startedAt) : 0;
  const remaining = Math.max(
    0,
    Math.ceil((CAMERA_LIVE_MAX_MS - elapsed) / 1000),
  );

  let badge: string | null = null;
  if (live?.playing) badge = `● En direct · ${formatElapsed(elapsed)}`;
  else if (live) badge = "Connexion…";
  else if (showPreview && loadedAt != null)
    badge = `Aperçu · ${formatSince(loadedAt)}`;

  return (
    <>
      <div
        className={`relative aspect-video overflow-hidden rounded-md bg-tile-fill ${live?.playing ? "outline-2 outline-security-alert/60" : ""}`}
      >
        {live ? (
          <CameraLive
            entityId={camera.cameraEntityId}
            label={camera.label}
            onPlaying={onPlaying}
            onFail={onFail}
          />
        ) : null}
        {/* Painted ABOVE the live video until its first frame: the video stays
            fully opaque (WebKit may refuse to autoplay a video it deems
            invisible), the preview simply covers it while the camera wakes. */}
        {showPreview && !live?.playing ? (
          <img
            src={poster.url}
            alt={`Aperçu ${camera.label}`}
            onLoad={() => {
              setLoadedAt(Date.now());
              setImageFailed(false);
            }}
            onError={() => setImageFailed(true)}
            className="absolute inset-0 h-full w-full object-cover"
          />
        ) : null}
        {posterLoading && !poster.url ? (
          <Skeleton className="absolute inset-0 h-full w-full" />
        ) : null}
        {!showPreview && !posterLoading && !live ? (
          <Centered>Aperçu indisponible</Centered>
        ) : null}
        {badge ? (
          <span
            className={`absolute bottom-2 left-2 rounded-sm px-2 py-0.5 text-meta tabular-nums text-text ${live?.playing ? "bg-security-alert/40" : "bg-black/60"}`}
          >
            {badge}
          </span>
        ) : null}
      </div>
      <div className="flex gap-2">
        {live ? (
          <ActionButton onClick={onStop}>■ Arrêter</ActionButton>
        ) : canLive ? (
          <ActionButton primary onClick={onStart}>
            ▶ Voir en direct
          </ActionButton>
        ) : null}
        {notice === "failed" && !live ? (
          <ActionButton
            onClick={() => {
              // ONE snapshot, on this tap only (D2) — never on a timer.
              setImageFailed(false);
              setRetried(true);
              void poster.refresh();
            }}
          >
            Nouvel aperçu
          </ActionButton>
        ) : null}
      </div>
      <StatusLine>
        {live
          ? `S'arrête seul dans ${remaining} s (batterie)`
          : notice === "failed"
            ? "Direct indisponible"
            : notice === "timeout"
              ? "Direct arrêté · relancer ?"
              : null}
      </StatusLine>
    </>
  );
}

function ActionButton({
  primary = false,
  onClick,
  children,
}: {
  primary?: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-[56px] flex-1 items-center justify-center rounded-md border px-3 text-label font-semibold ${primary ? "border-white/30 bg-white/12" : "border-tile-border bg-tile-fill"}`}
    >
      {children}
    </button>
  );
}

/** One line under the buttons, height kept even when empty (no jump). */
function StatusLine({ children }: { children?: string | null }) {
  return (
    <p className="min-h-[16px] text-meta tabular-nums text-text-muted">
      {children}
    </p>
  );
}

function Centered({ children }: { children: string }) {
  return (
    <p className="absolute inset-0 flex items-center justify-center text-label text-text-muted">
      {children}
    </p>
  );
}

/** "m:ss" since the tap. */
function formatElapsed(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** `Date.now()`, refreshed every second while `active` (the countdown). */
function useSecondTick(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [active]);
  return now;
}
