import { describe, it, expect, vi, beforeEach } from "vitest";

const hls = vi.hoisted(() => ({
  instances: [] as {
    on: ReturnType<typeof vi.fn>;
    loadSource: ReturnType<typeof vi.fn>;
    attachMedia: ReturnType<typeof vi.fn>;
    destroy: ReturnType<typeof vi.fn>;
  }[],
}));

vi.mock("hls.js", () => ({
  default: class {
    static Events = { ERROR: "hlsError" };
    on = vi.fn();
    loadSource = vi.fn();
    attachMedia = vi.fn();
    destroy = vi.fn();
    constructor() {
      hls.instances.push(this);
    }
  },
}));

import { attachHls } from "./camera-player";

const URL_ = "/api/hls/abc/master_playlist.m3u8";

function video(nativeHls: boolean): HTMLVideoElement {
  const v = document.createElement("video");
  v.canPlayType = vi.fn(() => (nativeHls ? "maybe" : "")) as never;
  v.load = vi.fn();
  return v;
}

const flush = () => new Promise((r) => setTimeout(r, 0));

beforeEach(() => {
  hls.instances.length = 0;
});

describe("attachHls (Story 4.2, AC 13)", () => {
  it("native HLS (the kiosk's Safari): sets src, and the teardown drops it", async () => {
    const v = video(true);
    const stop = attachHls(v, URL_);
    expect(v.getAttribute("src")).toBe(URL_);
    stop();
    expect(v.hasAttribute("src")).toBe(false);
    expect(v.load).toHaveBeenCalled();
    await flush();
    expect(hls.instances).toHaveLength(0); // hls.js never loaded natively
  });

  it("no native HLS: loads hls.js on demand, attaches, and destroys on teardown", async () => {
    const v = video(false);
    const stop = attachHls(v, URL_);
    await flush();
    expect(hls.instances).toHaveLength(1);
    const [h] = hls.instances;
    expect(h.loadSource).toHaveBeenCalledWith(URL_);
    expect(h.attachMedia).toHaveBeenCalledWith(v);
    expect(v.hasAttribute("src")).toBe(false);
    stop();
    expect(h.destroy).toHaveBeenCalled();
  });

  it("a FATAL hls.js error is reported, a recoverable one is not", async () => {
    const onError = vi.fn();
    attachHls(video(false), URL_, onError);
    await flush();
    const [h] = hls.instances;
    const [event, handler] = h.on.mock.calls[0];
    expect(event).toBe("hlsError");
    handler(event, { fatal: false });
    expect(onError).not.toHaveBeenCalled();
    handler(event, { fatal: true });
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it("torn down before hls.js has loaded: never attaches (no orphan stream)", async () => {
    const v = video(false);
    const stop = attachHls(v, URL_);
    stop();
    await flush();
    expect(hls.instances).toHaveLength(0);
  });
});
