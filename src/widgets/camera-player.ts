/**
 * Attach an HLS stream to a `<video>` (Story 4.2, AC 13, decision D4) and
 * return its teardown.
 *
 * - Safari (the kiosk, iPadOS 16.6) plays HLS NATIVELY: `canPlayType` answers
 *   for `application/vnd.apple.mpegurl` → `video.src = url`.
 * - Elsewhere (Chrome/Mac, second instrument only), `hls.js` is loaded with a
 *   DYNAMIC import so it stays out of the home chunk and the service-worker
 *   precache (AD-9: only `assets/index-*` is precached).
 *
 * The teardown stops every HLS request: `hls.destroy()`, or, natively,
 * removing `src` + `load()` (the documented way to make a media element drop
 * its resource). HA then closes the camera stream after its idle timeout —
 * that is what lets a battery camera go back to sleep.
 *
 * Safe if torn down BEFORE `hls.js` has finished loading: the import resolves
 * into a cancelled attachment and never touches the video.
 *
 * `onError` (hls.js path): a FATAL hls.js error or a failed chunk import. With
 * Media Source Extensions a network failure does not fire the `<video>`'s
 * `error` event, so without it a dead stream would only end at the 60 s cap.
 * The native path reports through the `<video>` itself.
 */
export function attachHls(
  video: HTMLVideoElement,
  url: string,
  onError?: () => void,
): () => void {
  if (video.canPlayType("application/vnd.apple.mpegurl")) {
    video.src = url;
    return () => {
      video.removeAttribute("src");
      video.load();
    };
  }

  let cancelled = false;
  let destroy: (() => void) | null = null;
  import("hls.js")
    .then(({ default: Hls }) => {
      if (cancelled) return;
      const hls = new Hls();
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal && !cancelled) onError?.();
      });
      hls.loadSource(url);
      hls.attachMedia(video);
      destroy = () => hls.destroy();
    })
    .catch(() => {
      if (!cancelled) onError?.();
    });
  return () => {
    cancelled = true;
    destroy?.();
  };
}
