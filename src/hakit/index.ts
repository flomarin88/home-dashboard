/**
 * `src/hakit/` — the sole Home Assistant connectivity seam (AD-2).
 *
 * Import HA access from here (or from `@hakit/core` hooks used *within* the
 * tree mounted by `HakitProvider`). Do not open REST/WebSocket connections to
 * HA anywhere else. Camera media goes through `useCamera` (`@hakit/core`) too:
 * the only traffic outside the WebSocket is the HTTP load, by `<img>` /
 * `<video>` / `hls.js`, of URLs SIGNED by HA (Story 4.2; AD-2 as amended by the
 * SCP of 2026-11-27 — the planned `src/media/` helper was never needed).
 */
export { HakitProvider } from "./HakitProvider";
export { hassUrl, hassToken, isConfigured } from "./config";
