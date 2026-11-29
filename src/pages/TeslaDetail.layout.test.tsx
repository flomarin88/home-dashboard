import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, cleanup, act } from "@testing-library/react";
import "../index.css";

/**
 * /tesla in a real engine (Story 12.1, AC 10; extends the 13.1 guard, TD-9).
 * `npm run test:layout` — vitest browser mode + Playwright WebKit, compiled
 * Tailwind, 1024×748 (vitest.layout.config.ts).
 *
 * MAXIMUM known content: charging (end, power + rate), asleep away from home
 * (the longest header text), every door and window open (the longest lists,
 * which wrap), every heater on and its command waking (« Réveil de la
 * voiture… », Story 12.2), two-digit negative temperatures; then the
 * battery level lost (« Hors ligne »).
 *
 * A guard, not a proof: desktop WebKit, not iPadOS 16.6, no SF Pro.
 */

const hass = vi.hoisted(() => ({ connection: "connected", heroLost: false }));

vi.mock("@hakit/core", () => {
  const states: Record<string, string> = {
    niveau_de_batterie: "100",
    autonomie_de_batterie: "498.7",
    en_charge: "charging",
    temps_avant_la_charge_complete: "2026-11-29T05:10:00Z",
    limite_de_recharge: "100",
    courant_de_recharge: "16",
    recharge: "on",
    puissance_du_chargeur: "11.4",
    vitesse_de_charge: "72.6",
    energie_de_charge_ajoutee: "127.4",
    cable_de_charge: "on",
    statut: "off",
    temperature_interieure: "-12.5",
    temperature_exterieure: "-18.5",
    climatisation: "heat_cool",
    degivrage: "on",
    chauffage_du_siege_avant_gauche: "medium",
    siege_chauffant_avant_droit: "medium",
    volant_chauffant: "high",
    verrou: "unlocked",
    mode_sentinelle: "off",
    coffre: "open",
    coffre_avant: "open",
    trappe_de_charge: "open",
    emplacement: "not_home",
  };
  return {
    // Bound by `../hakit` (HakitProvider): browser-mode ESM checks names.
    HassConnect: () => null,
    useEntity: (id: string) => {
      const role = id.replace(/^[a-z_]+\.parking_tesla_/, "");
      let state = states[role];
      if (role.startsWith("portiere_") || role.startsWith("vitre_"))
        state = "on";
      if (role === "niveau_de_batterie" && hass.heroLost) state = "unavailable";
      if (state === undefined) return null;
      const options: Record<string, string[]> = {
        chauffage_du_siege_avant_gauche: ["off", "low", "medium", "high"],
        siege_chauffant_avant_droit: ["off", "low", "medium", "high"],
        volant_chauffant: ["off", "low", "high"],
      };
      return {
        state,
        last_changed: "2026-11-28T21:42:00Z",
        last_updated: "2026-11-28T21:42:00Z",
        attributes:
          role === "climatisation"
            ? { temperature: 28, hvac_modes: ["off", "heat_cool"] }
            : role in options
              ? { options: options[role] }
              : role === "limite_de_recharge"
                ? { min: 50, max: 100 }
                : role === "courant_de_recharge"
                  ? { min: 0, max: 32 }
                  : {},
        // Story 12.2: the cabin commands call entity.service.* (no-ops).
        service: new Proxy({}, { get: () => () => Promise.resolve() }),
      };
    },
    useHass: (selector: (s: { connectionStatus: string }) => unknown) =>
      selector({ connectionStatus: hass.connection }),
    useService: () => new Proxy({}, { get: () => () => Promise.resolve() }),
  };
});

import { TeslaDetailContent } from "./TeslaDetail";
import { usePendingStore } from "../state/pending";
import { KioskFrame } from "../test/kiosk-frame";
import {
  expectHeaderFits,
  expectInside,
  expectStageFits,
  settle,
} from "../test/kiosk-measure";

function Tesla() {
  return (
    <KioskFrame path="/tesla">
      <TeslaDetailContent />
    </KioskFrame>
  );
}

beforeEach(() => {
  hass.connection = "connected";
  hass.heroLost = false;
});
afterEach(cleanup);

function header() {
  return Array.from(document.querySelectorAll("button"))
    .find((b) => /Accueil/.test(b.textContent ?? ""))!
    .closest("div")!;
}

/** Each card holds its heading and every row, the right edge included. */
function expectCardsHold(state: string): string[] {
  const cards = Array.from(document.querySelectorAll("section"));
  expect(cards).toHaveLength(3);
  return cards.map((card) => {
    const rows = [
      card.firstElementChild!,
      ...Array.from(card.lastElementChild!.querySelectorAll(":scope > *")),
    ];
    const spare = expectInside(card, rows, `[${state}] card`);
    return `[${state}] card "${card.querySelector("h2")?.textContent}": ${card.getBoundingClientRect().height.toFixed(0)}px high, ${spare.right.toFixed(1)}px right`;
  });
}

describe("TeslaDetail — fits 1024×748 with the maximum known content (WebKit)", () => {
  it("everything open, asleep away from home: no scroll, cards hold, header fits", async () => {
    const { getByText, getAllByText } = render(<Tesla />);
    // Doors AND windows: both lists at their longest.
    expect(
      getAllByText(
        "Avant gauche, Avant droite, Arrière gauche, Arrière droite",
      ),
    ).toHaveLength(2);
    expect(getByText(/Endormie · depuis .* · hors de la maison/)).toBeTruthy();
    // 12.2: the longest command status, on the defrost button.
    act(() => {
      getAllByText("Dégivrage")[0].closest("button")!.click();
    });
    // 12.3: the charge button waking too (the Recharge card at its highest).
    act(() => {
      getAllByText("Arrêter la charge")[0].closest("button")!.click();
    });
    // 12.4: « Verrouiller » (unlocked, doors open → the warning) waking too.
    expect(
      getAllByText("Une portière est ouverte : la voiture peut refuser"),
    ).toHaveLength(1);
    // The État card at ITS highest: warning + « Verrouiller » (before the tap).
    console.info(
      [expectStageFits("before lock"), ...expectCardsHold("before lock")].join(
        "\n",
      ),
    );
    act(() => {
      getAllByText("Verrouiller")[0].closest("button")!.click();
    });
    expect(getAllByText("Réveil de la voiture…").length).toBe(3);
    // The État card at its TALLEST: the lock command timed out — warning +
    // « Voiture injoignable » + the button again (review 12.4, AC 7).
    const lockId = "lock.parking_tesla_verrou";
    act(() => {
      usePendingStore.setState((st) => ({
        byId: {
          ...st.byId,
          [lockId]: { ...st.byId[lockId], expiresAt: Date.now() - 1 },
        },
      }));
    });
    await new Promise((r) => setTimeout(r, 20));
    expect(getAllByText("Voiture injoignable").length).toBeGreaterThan(0);
    await settle();
    console.info(
      [
        expectStageFits("lock timed out"),
        ...expectCardsHold("lock timed out"),
      ].join("\n"),
    );
    await settle();
    console.info(
      [
        expectStageFits("max"),
        expectHeaderFits(header(), "max"),
        ...expectCardsHold("max"),
      ].join("\n"),
    );
  });

  it("battery level lost: « Hors ligne » in the header still fits", async () => {
    hass.heroLost = true;
    const { getByText } = render(<Tesla />);
    expect(getByText(/^Hors ligne/)).toBeTruthy();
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
