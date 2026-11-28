import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, cleanup, fireEvent, act } from "@testing-library/react";
import "../index.css";

/**
 * /cameras in a real engine (Story 4.2, AC 7; extends the 13.1 guard, TD-9).
 * `npm run test:layout` — vitest browser mode + Playwright WebKit, compiled
 * Tailwind, 1024×748 (vitest.layout.config.ts).
 *
 * MAXIMUM known content: the Jardin LIVE (badge, outline, « Arrêter », the
 * countdown line) beside the Entrée after a FAILED live (« Voir en direct » +
 * « Nouvel aperçu » side by side, « Direct indisponible »); then both
 * previews; then the socket lost (offline stamp in each card header).
 *
 * The HLS player is mocked (no camera here); the preview is a real image so
 * the 16:9 zone is measured with something painted in it.
 *
 * A guard, not a proof: desktop WebKit, not iPadOS 16.6, no SF Pro.
 */

const PIXEL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

const hass = vi.hoisted(() => ({
  connection: "connected",
  streamError: "" as string,
}));

vi.mock("@hakit/core", () => {
  const entity = (state: string) => ({
    state,
    last_changed: "2026-11-28T08:15:00Z",
    last_updated: "2026-11-28T08:15:00Z",
    attributes: {},
  });
  return {
    // Bound by `../hakit` (HakitProvider): browser-mode ESM checks names.
    HassConnect: () => null,
    useEntity: (id: string) => {
      if (id.startsWith("camera.")) return entity("idle");
      if (id.includes("batterie")) return entity("100");
      return null;
    },
    useHass: (selector: (s: { connectionStatus: string }) => unknown) =>
      selector({ connectionStatus: hass.connection }),
    useCamera: (id: string) => ({
      poster: { url: PIXEL, loading: false, refresh: () => Promise.resolve() },
      stream: {
        loading: false,
        url: "/api/hls/x/master_playlist.m3u8",
        error:
          hass.streamError && id.includes(hass.streamError)
            ? new Error("no stream")
            : undefined,
      },
    }),
  };
});

vi.mock("../widgets/camera-player", () => ({
  attachHls: () => () => {},
}));

import { CamerasDetailContent } from "./CamerasDetail";
import { camerasConfig } from "../entities";
import { KioskFrame } from "../test/kiosk-frame";
import {
  expectHeaderFits,
  expectInside,
  expectStageFits,
  settle,
} from "../test/kiosk-measure";

function Cameras() {
  return (
    <KioskFrame path="/cameras">
      <CamerasDetailContent cameras={camerasConfig().cameras} />
    </KioskFrame>
  );
}

beforeEach(() => {
  hass.connection = "connected";
  hass.streamError = "";
});
afterEach(cleanup);

function header() {
  return Array.from(document.querySelectorAll("button"))
    .find((b) => /Accueil/.test(b.textContent ?? ""))!
    .closest("div")!;
}

/** Every card holds its header, image zone, buttons and status line. */
function expectCardsHold(state: string): string[] {
  const cards = Array.from(document.querySelectorAll("section"));
  expect(cards).toHaveLength(2);
  return cards.map((card) => {
    const items = Array.from(card.children);
    const spare = expectInside(card, items, `[${state}] card`);
    const zone = card.querySelector(".aspect-video")!.getBoundingClientRect();
    expect(
      Math.abs(zone.width / zone.height - 16 / 9),
      `[${state}] image zone is not 16:9`,
    ).toBeLessThan(0.02);
    return `[${state}] card "${card.querySelector("h2")?.textContent}": image ${zone.width.toFixed(0)}×${zone.height.toFixed(0)}, ${spare.bottom.toFixed(1)}px spare below, ${spare.right.toFixed(1)}px right`;
  });
}

async function images() {
  for (const img of document.querySelectorAll("img"))
    if (!img.complete) await new Promise((r) => (img.onload = r));
}

describe("CamerasDetail — fits 1024×748 with the maximum known content (WebKit)", () => {
  it("one live + one failed live: no scroll, cards hold, header fits", async () => {
    hass.streamError = "entree"; // the Entrée's live fails at once
    const { getAllByRole, getByText, getByTestId } = render(<Cameras />);
    const [entree, jardin] = getAllByRole("button", {
      name: "▶ Voir en direct",
    });
    fireEvent.click(entree);
    expect(getByText("Nouvel aperçu")).toBeTruthy();
    fireEvent.click(jardin);
    act(() => {
      getByTestId("camera-live").dispatchEvent(new Event("playing"));
    });
    expect(getByText(/^● En direct · /)).toBeTruthy();
    expect(getByText(/^S'arrête seul dans \d+ s \(batterie\)$/)).toBeTruthy();
    expect(getByText("Direct indisponible")).toBeTruthy();
    await images();
    await settle();
    console.info(
      [
        expectStageFits("live"),
        expectHeaderFits(header(), "live"),
        ...expectCardsHold("live"),
      ].join("\n"),
    );
  });

  it("both previews: no scroll, cards hold", async () => {
    render(<Cameras />);
    await images();
    await settle();
    console.info(
      [expectStageFits("preview"), ...expectCardsHold("preview")].join("\n"),
    );
  });

  it("socket lost: offline stamps in the card headers still fit", async () => {
    hass.connection = "disconnected";
    render(<Cameras />);
    await images();
    await settle();
    console.info(
      [
        expectStageFits("offline"),
        expectHeaderFits(header(), "offline"),
        ...expectCardsHold("offline"),
      ].join("\n"),
    );
  });
});
