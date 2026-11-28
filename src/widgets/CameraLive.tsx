import { useEffect, useRef, useState } from "react";
import { useCamera } from "@hakit/core";
import { attachHls } from "./camera-player";
import { CAMERA_CONNECT_TIMEOUT_MS } from "../config";

/**
 * CameraLive — the live view of ONE camera (Story 4.2, AC 9, 12, 13).
 *
 * MOUNTED ONLY ON A TAP, and unmounted to stop: `useCamera(id, { poster:
 * false })` sends `camera/stream` as soon as it mounts, which opens the stream
 * in HA and wakes the battery camera. Unmounting tears the HLS player down
 * (`attachHls`'s teardown), HA then closes the stream after its idle timeout.
 * The page decides when it is mounted (one camera at a time, 60 s, page left,
 * screen asleep, « Arrêter »).
 *
 * The page paints the preview ABOVE it until its first frame (`playing`), so
 * the image stays on screen while the camera wakes. No frame within
 * `CAMERA_CONNECT_TIMEOUT_MS`, a stream error or a player error → `onFail`.
 */
export function CameraLive({
  entityId,
  label,
  onPlaying,
  onFail,
}: {
  entityId: string;
  label: string;
  onPlaying: () => void;
  onFail: () => void;
}) {
  const { stream } = useCamera(entityId as `camera.${string}`, {
    poster: false,
  });
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  // Latest callbacks, without re-running the effects that use them.
  const onFailRef = useRef(onFail);
  const onPlayingRef = useRef(onPlaying);
  useEffect(() => {
    onFailRef.current = onFail;
    onPlayingRef.current = onPlaying;
  });

  useEffect(() => {
    if (stream.error) onFailRef.current();
  }, [stream.error]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !stream.url) return;
    // React sets `muted` as a property only; iOS Safari wants the ATTRIBUTE
    // too before it lets an inline video autoplay (the URL arrives after the
    // tap, outside the user gesture).
    video.muted = true;
    video.defaultMuted = true;
    video.setAttribute("muted", "");
    return attachHls(video, stream.url, () => onFailRef.current());
  }, [stream.url]);

  useEffect(() => {
    if (playing) return;
    const t = setTimeout(() => onFailRef.current(), CAMERA_CONNECT_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [playing]);

  return (
    <video
      ref={videoRef}
      data-testid="camera-live"
      aria-label={`Direct ${label}`}
      muted
      playsInline
      autoPlay
      onPlaying={() => {
        setPlaying(true);
        onPlayingRef.current();
      }}
      onError={() => onFailRef.current()}
      className="absolute inset-0 h-full w-full object-cover"
    />
  );
}
