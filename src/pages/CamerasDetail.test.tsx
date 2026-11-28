import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act, within } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";

type CamOpts = { stream?: boolean; poster?: boolean };

const ha = vi.hoisted(() => ({
  connectionStatus: "connected" as string,
  states: {} as Record<string, string | undefined>,
  // Every useCamera call, to prove no stream opens before the tap.
  calls: [] as { id: string; opts: CamOpts }[],
  poster: {} as Record<
    string,
    { url?: string; loading: boolean; error?: Error }
  >,
  stream: {} as Record<string, { url?: string; error?: Error }>,
  refresh: vi.fn(),
  teardown: vi.fn(),
  attach: vi.fn(),
}));

vi.mock("@hakit/core", () => ({
  useEntity: (id: string) => {
    const state = ha.states[id];
    if (state === undefined) return null;
    return { state, last_changed: "2026-11-28T07:00:00Z", attributes: {} };
  },
  useHass: (selector: (s: { connectionStatus: string }) => unknown) =>
    selector({ connectionStatus: ha.connectionStatus }),
  useCamera: (id: string, opts: CamOpts) => {
    ha.calls.push({ id, opts });
    return {
      poster: { ...(ha.poster[id] ?? { loading: false }), refresh: ha.refresh },
      stream: { loading: false, ...(ha.stream[id] ?? {}) },
    };
  },
}));

vi.mock("../widgets/camera-player", () => ({
  attachHls: (video: HTMLVideoElement, url: string) => {
    ha.attach(video, url);
    return ha.teardown;
  },
}));

import { CamerasDetail, CamerasDetailContent } from "./CamerasDetail";
import { camerasConfig } from "../entities";
import { CAMERA_LIVE_MAX_MS, CAMERA_CONNECT_TIMEOUT_MS } from "../config";

const ENTREE = "camera.entree_fluide";
const JARDIN = "camera.jardin_fluide";

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/cameras"]}>
      <Routes>
        <Route path="/" element={<p>accueil</p>} />
        <Route
          path="/cameras"
          element={<CamerasDetailContent cameras={camerasConfig().cameras} />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

function card(label: string): HTMLElement {
  return screen.getByRole("heading", { name: label }).closest("section")!;
}

const liveButton = (label: string) =>
  within(card(label)).getByRole("button", { name: "▶ Voir en direct" });

function startLive(label: string) {
  fireEvent.click(liveButton(label));
}

function playing(label: string) {
  fireEvent.playing(within(card(label)).getByTestId("camera-live"));
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 10, 28, 14, 30));
  ha.connectionStatus = "connected";
  ha.states = {
    [ENTREE]: "idle",
    [JARDIN]: "idle",
    "sensor.entree_batterie": "87",
    "sensor.jardin_batterie": "92",
  };
  ha.calls = [];
  ha.poster = {
    [ENTREE]: { url: "/api/camera_proxy/entree?sig", loading: false },
    [JARDIN]: { url: "/api/camera_proxy/jardin?sig", loading: false },
  };
  ha.stream = {
    [ENTREE]: { url: "/api/hls/e/master_playlist.m3u8" },
    [JARDIN]: { url: "/api/hls/j/master_playlist.m3u8" },
  };
  ha.refresh.mockClear();
  ha.teardown.mockClear();
  ha.attach.mockClear();
});
afterEach(() => vi.useRealTimers());

describe("CamerasDetail (Story 4.2) — preview once, live on tap", () => {
  it("on mount, one preview per camera and NO stream (stream: false only)", () => {
    renderPage();
    const ids = new Set(ha.calls.map((c) => c.id));
    expect(ids).toEqual(new Set([ENTREE, JARDIN]));
    for (const c of ha.calls) expect(c.opts.stream).toBe(false);
    expect(screen.queryByTestId("camera-live")).toBeNull();
    expect(ha.attach).not.toHaveBeenCalled();
  });

  it("dates the preview with the time it LOADED (« Aperçu · HH:MM »)", () => {
    renderPage();
    const img = within(card("Entrée")).getByRole("img", {
      name: "Aperçu Entrée",
    });
    expect(within(card("Entrée")).queryByText(/^Aperçu ·/)).toBeNull();
    fireEvent.load(img);
    expect(within(card("Entrée")).getByText("Aperçu · 14:30")).toBeTruthy();
  });

  it("the tap mounts the live view: « Connexion… » then « En direct » with the countdown", () => {
    renderPage();
    startLive("Entrée");
    const liveCalls = ha.calls.filter((c) => c.opts.stream !== false);
    expect(
      liveCalls.every((c) => c.id === ENTREE && c.opts.poster === false),
    ).toBe(true);
    expect(liveCalls.length).toBeGreaterThan(0);
    expect(ha.attach).toHaveBeenCalledWith(
      expect.any(HTMLVideoElement),
      "/api/hls/e/master_playlist.m3u8",
    );
    expect(within(card("Entrée")).getByText("Connexion…")).toBeTruthy();
    // While the camera wakes, the preview is painted AFTER (above) the video.
    const zone = within(card("Entrée")).getByTestId(
      "camera-live",
    ).parentElement!;
    const img = within(zone).getByRole("img", { name: "Aperçu Entrée" });
    expect(
      within(zone).getByTestId("camera-live").compareDocumentPosition(img) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    playing("Entrée");
    expect(
      within(zone).queryByRole("img", { name: "Aperçu Entrée" }),
    ).toBeNull();
    expect(within(card("Entrée")).getByText("● En direct · 0:00")).toBeTruthy();
    expect(
      within(card("Entrée")).getByText("S'arrête seul dans 60 s (batterie)"),
    ).toBeTruthy();
    act(() => vi.advanceTimersByTime(24_000));
    expect(within(card("Entrée")).getByText("● En direct · 0:24")).toBeTruthy();
    expect(
      within(card("Entrée")).getByText("S'arrête seul dans 36 s (batterie)"),
    ).toBeTruthy();
  });

  it("muted, inline, autoplay: the only way iOS plays it without a gesture", () => {
    renderPage();
    startLive("Entrée");
    const video = within(card("Entrée")).getByTestId(
      "camera-live",
    ) as HTMLVideoElement;
    expect(video.muted).toBe(true);
    expect(video.hasAttribute("muted")).toBe(true);
    expect(video.hasAttribute("playsinline")).toBe(true);
    expect(video.autoplay).toBe(true);
  });

  it("only ONE camera live: starting the Jardin stops the Entrée", () => {
    renderPage();
    startLive("Entrée");
    playing("Entrée");
    startLive("Jardin");
    expect(ha.teardown).toHaveBeenCalledTimes(1);
    expect(screen.getAllByTestId("camera-live")).toHaveLength(1);
    expect(within(card("Jardin")).getByTestId("camera-live")).toBeTruthy();
  });

  it("« Arrêter » unmounts the live view", () => {
    renderPage();
    startLive("Entrée");
    playing("Entrée");
    fireEvent.click(
      within(card("Entrée")).getByRole("button", { name: "■ Arrêter" }),
    );
    expect(screen.queryByTestId("camera-live")).toBeNull();
    expect(ha.teardown).toHaveBeenCalledTimes(1);
    expect(liveButton("Entrée")).toBeTruthy();
  });

  it("stops by itself after CAMERA_LIVE_MAX_MS: « Direct arrêté · relancer ? »", () => {
    renderPage();
    startLive("Entrée");
    playing("Entrée");
    act(() => vi.advanceTimersByTime(CAMERA_LIVE_MAX_MS - 1));
    expect(screen.getByTestId("camera-live")).toBeTruthy();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByTestId("camera-live")).toBeNull();
    expect(ha.teardown).toHaveBeenCalledTimes(1);
    expect(
      within(card("Entrée")).getByText("Direct arrêté · relancer ?"),
    ).toBeTruthy();
  });

  it("stops when the screen goes to sleep (visibilitychange → hidden)", () => {
    renderPage();
    startLive("Entrée");
    playing("Entrée");
    const vis = vi
      .spyOn(document, "visibilityState", "get")
      .mockReturnValue("hidden");
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(screen.queryByTestId("camera-live")).toBeNull();
    expect(ha.teardown).toHaveBeenCalledTimes(1);
    vis.mockRestore();
  });

  it("stops when the page is left (« ‹ Accueil »)", () => {
    renderPage();
    startLive("Entrée");
    playing("Entrée");
    fireEvent.click(screen.getByRole("button", { name: "‹ Accueil" }));
    expect(screen.getByText("accueil")).toBeTruthy();
    expect(ha.teardown).toHaveBeenCalledTimes(1);
  });

  it("no first frame within CAMERA_CONNECT_TIMEOUT_MS → « Direct indisponible », then ONE snapshot per tap", () => {
    renderPage();
    startLive("Entrée");
    act(() => vi.advanceTimersByTime(CAMERA_CONNECT_TIMEOUT_MS - 1));
    expect(screen.getByTestId("camera-live")).toBeTruthy();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.queryByTestId("camera-live")).toBeNull();
    expect(
      within(card("Entrée")).getByText("Direct indisponible"),
    ).toBeTruthy();
    expect(liveButton("Entrée")).toBeTruthy();
    const again = within(card("Entrée")).getByRole("button", {
      name: "Nouvel aperçu",
    });
    // Never refreshed on its own, however long the page stays open.
    act(() => vi.advanceTimersByTime(10 * 60_000));
    expect(ha.refresh).not.toHaveBeenCalled();
    fireEvent.click(again);
    expect(ha.refresh).toHaveBeenCalledTimes(1);
  });

  it("a stream error fails at once (no 15 s wait)", () => {
    ha.stream[ENTREE] = { error: new Error("no stream") };
    renderPage();
    startLive("Entrée");
    expect(screen.queryByTestId("camera-live")).toBeNull();
    expect(
      within(card("Entrée")).getByText("Direct indisponible"),
    ).toBeTruthy();
  });

  it("a player error fails the live view", () => {
    renderPage();
    startLive("Entrée");
    fireEvent.error(screen.getByTestId("camera-live"));
    expect(
      within(card("Entrée")).getByText("Direct indisponible"),
    ).toBeTruthy();
  });

  it("a failed preview reads « Aperçu indisponible », live still offered", () => {
    ha.poster[ENTREE] = { loading: false, error: new Error("snapshot") };
    renderPage();
    expect(
      within(card("Entrée")).getByText("Aperçu indisponible"),
    ).toBeTruthy();
    expect(liveButton("Entrée")).toBeTruthy();
  });

  it("an unavailable camera: « Aperçu indisponible », no live button", () => {
    ha.states[ENTREE] = "unavailable";
    // What the real hook gives: loading starts true and is never reset when
    // the camera is unavailable (it skips the fetch) — review P1-1.
    ha.poster[ENTREE] = { loading: true };
    renderPage();
    expect(
      within(card("Entrée")).getByText("Aperçu indisponible"),
    ).toBeTruthy();
    expect(
      within(card("Entrée")).queryByRole("button", { name: /Voir en direct/ }),
    ).toBeNull();
    expect(card("Entrée").querySelector(".animate-pulse")).toBeNull();
  });

  it("« Nouvel aperçu » shows the new image even though hakit keeps the first error", () => {
    // hakit never clears `poster.error` after a later success (review P1-2).
    ha.poster[ENTREE] = { loading: false, error: new Error("waking") };
    const { rerender } = renderPage();
    startLive("Entrée");
    act(() => vi.advanceTimersByTime(CAMERA_CONNECT_TIMEOUT_MS));
    fireEvent.click(
      within(card("Entrée")).getByRole("button", { name: "Nouvel aperçu" }),
    );
    ha.poster[ENTREE] = {
      loading: false,
      error: new Error("waking"),
      url: "/api/camera_proxy/entree?sig2",
    };
    rerender(
      <MemoryRouter initialEntries={["/cameras"]}>
        <Routes>
          <Route
            path="/cameras"
            element={<CamerasDetailContent cameras={camerasConfig().cameras} />}
          />
        </Routes>
      </MemoryRouter>,
    );
    expect(
      within(card("Entrée")).getByRole("img", { name: "Aperçu Entrée" }),
    ).toBeTruthy();
  });

  it("a camera HA does not know is never handed to useCamera (it would throw)", () => {
    ha.states[ENTREE] = undefined;
    renderPage();
    expect(ha.calls.some((c) => c.id === ENTREE)).toBe(false);
    expect(
      within(card("Entrée")).getByText("Aperçu indisponible"),
    ).toBeTruthy();
  });

  it("socket lost: offline stamp, no live button", () => {
    ha.connectionStatus = "disconnected";
    renderPage();
    expect(
      within(card("Entrée")).getByText(/Hors ligne/, { selector: ".sr-only" }),
    ).toBeTruthy();
    expect(
      within(card("Entrée")).queryByRole("button", { name: /Voir en direct/ }),
    ).toBeNull();
  });
});

describe("CamerasDetail guard", () => {
  it("without HA configured: « Caméras non configurées » and the header", () => {
    render(
      <MemoryRouter>
        <CamerasDetail />
      </MemoryRouter>,
    );
    expect(screen.getByText("Caméras non configurées.")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Caméras" })).toBeTruthy();
  });
});
