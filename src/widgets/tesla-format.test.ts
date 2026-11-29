import { describe, it, expect } from "vitest";
import {
  chargingLabel,
  isPlugged,
  chargeLine,
  roundKm,
  formatTemp,
  cabinLine,
  teslaAlert,
  freshnessLabel,
  seatHeatLabel,
  openListLabel,
  locationLabel,
  climateLabel,
  lockLabel,
  coverLabel,
  spokenTesla,
  commandStatus,
  chargeAction,
  lockGesture,
  chargingLabelShort,
} from "./tesla-format";

// TZ pinned to Europe/Paris (vitest.config.ts).
const ENDS = "2026-11-29T05:10:00Z"; // 06:10 local

describe("chargingLabel (AC 4)", () => {
  it("puts every charging state into words, never the raw enum", () => {
    expect(chargingLabel("charging")).toBe("En charge");
    expect(chargingLabel("starting")).toBe("Démarrage de la charge");
    expect(chargingLabel("stopped")).toBe("Branchée · en pause");
    expect(chargingLabel("complete")).toBe("Charge terminée");
    expect(chargingLabel("no_power")).toBe("Branchée · pas de courant");
    expect(chargingLabel("disconnected")).toBe("Débranchée");
    for (const s of ["weird", "unavailable", "unknown", null, undefined])
      expect(chargingLabel(s)).toBe("—");
  });

  it("knows when the car is plugged in (plug icon)", () => {
    for (const s of ["charging", "starting", "stopped", "complete", "no_power"])
      expect(isPlugged(s)).toBe(true);
    for (const s of ["disconnected", "unavailable", null])
      expect(isPlugged(s)).toBe(false);
  });
});

describe("chargeLine (AC 4)", () => {
  it("charging with a valid end: « Pleine à HH:MM · lim. N % » + power", () => {
    expect(
      chargeLine({
        state: "charging",
        endsAt: ENDS,
        limit: "80",
        power: "7.2",
      }),
    ).toEqual({ left: "Pleine à 06:10 · lim. 80 %", right: "7.2 kW" });
  });

  it("not charging, or no valid end: « Limite N % », nothing on the right", () => {
    expect(
      chargeLine({
        state: "disconnected",
        endsAt: "unavailable",
        limit: "80",
        power: "0",
      }),
    ).toEqual({ left: "Limite 80 %", right: null });
    expect(
      chargeLine({
        state: "charging",
        endsAt: "unavailable",
        limit: "90",
        power: "7.2",
      }),
    ).toEqual({ left: "Limite 90 %", right: null });
  });

  it("no limit known: no left text rather than « Limite — % »", () => {
    expect(
      chargeLine({ state: "complete", endsAt: null, limit: null, power: null }),
    ).toEqual({ left: null, right: null });
  });
});

describe("numbers", () => {
  it("rounds the range to whole km", () => {
    expect(roundKm("346.68488448")).toBe(347);
    expect(roundKm("unavailable")).toBeNull();
    expect(roundKm(null)).toBeNull();
  });

  it("formats temperatures like the rest of the app (one decimal, °)", () => {
    expect(formatTemp("24.9")).toBe("24.9°");
    expect(formatTemp("8")).toBe("8.0°");
    expect(formatTemp("unavailable")).toBe("—");
    expect(cabinLine("24.9", "8")).toBe("Habitacle 24.9° · ext. 8.0°");
  });
});

describe("teslaAlert (AC 5)", () => {
  const ok = {
    lock: "locked",
    doors: ["off", "off", "off", "off"],
    windows: ["off", "off", "off", "off"],
    trunk: "closed",
    frunk: "closed",
  };

  it("nothing when everything is normal", () => {
    expect(teslaAlert(ok)).toBeNull();
  });

  it("each anomaly in words", () => {
    expect(teslaAlert({ ...ok, lock: "unlocked" })).toEqual({
      text: "Non verrouillée",
      extra: 0,
    });
    expect(
      teslaAlert({ ...ok, doors: ["off", "on", "off", "off"] })?.text,
    ).toBe("Portière ouverte");
    expect(
      teslaAlert({ ...ok, windows: ["on", "off", "off", "off"] })?.text,
    ).toBe("Vitre ouverte");
    expect(teslaAlert({ ...ok, frunk: "open" })?.text).toBe("Coffre ouvert");
  });

  it("several anomalies: the first in order, plus the count of the others", () => {
    expect(
      teslaAlert({
        ...ok,
        doors: ["on", "on", "off", "off"],
        windows: ["on", "off", "off", "off"],
        trunk: "open",
      }),
    ).toEqual({ text: "Portière ouverte", extra: 2 });
  });

  it("an unavailable / unknown / missing sensor never cries wolf", () => {
    expect(
      teslaAlert({
        lock: "unavailable",
        doors: ["unknown", null, "unavailable", undefined],
        windows: [null, null, null, null],
        trunk: "unknown",
        frunk: undefined,
      }),
    ).toBeNull();
  });
});

describe("freshnessLabel (AC 6, AD-19a)", () => {
  it("online, asleep with its time, or nothing", () => {
    expect(freshnessLabel("on", "2026-11-28T21:42:00Z")).toBe("En ligne");
    expect(freshnessLabel("off", "2026-11-28T21:42:00Z")).toBe(
      "Endormie · depuis 22:42",
    );
    expect(freshnessLabel("unavailable", "2026-11-28T21:42:00Z")).toBeNull();
    expect(freshnessLabel(null, undefined)).toBeNull();
  });
});

describe("page labels (AC 10)", () => {
  it("seat and wheel heating in words", () => {
    expect(seatHeatLabel("off")).toBe("Arrêt");
    expect(seatHeatLabel("low")).toBe("Doux");
    expect(seatHeatLabel("medium")).toBe("Moyen");
    expect(seatHeatLabel("high")).toBe("Fort");
    expect(seatHeatLabel("unavailable")).toBe("—");
  });

  it("doors / windows: « Toutes fermées », the open ones, or « — »", () => {
    const e = (state: string | null, label: string) => ({ label, state });
    expect(
      openListLabel([e("off", "Avant gauche"), e("off", "Avant droite")]),
    ).toBe("Toutes fermées");
    expect(
      openListLabel([
        e("on", "Avant gauche"),
        e("off", "Avant droite"),
        e("on", "Arrière droite"),
      ]),
    ).toBe("Avant gauche, Arrière droite");
    expect(
      openListLabel([e(null, "Avant gauche"), e("unknown", "Avant droite")]),
    ).toBe("—");
  });

  it("location in words only (never coordinates)", () => {
    expect(locationLabel("home")).toBe("À la maison");
    expect(locationLabel("not_home")).toBe("Hors de la maison");
    expect(locationLabel("Travail")).toBe("Hors de la maison");
    expect(locationLabel("unavailable")).toBeNull();
    expect(locationLabel(null)).toBeNull();
  });

  it("climate, lock and covers in words", () => {
    expect(climateLabel("off", 21)).toBe("Arrêtée");
    expect(climateLabel("heat_cool", 21)).toBe("En marche · 21°");
    expect(climateLabel("heat_cool", undefined)).toBe("En marche");
    // Same value as the setpoint control, never rounded away (12.2 review).
    expect(climateLabel("heat_cool", 21.5)).toBe("En marche · 21.5°");
    expect(climateLabel("unavailable", 21)).toBe("—");
    expect(lockLabel("locked")).toBe("Verrouillée");
    expect(lockLabel("unlocked")).toBe("Non verrouillée");
    expect(lockLabel(null)).toBe("—");
    expect(coverLabel("closed")).toBe("Fermé");
    expect(coverLabel("open")).toBe("Ouvert");
    expect(coverLabel("unknown")).toBe("—");
  });
});

describe("spokenTesla (AC 8)", () => {
  it("reads the whole card, in order", () => {
    expect(
      spokenTesla({
        level: 70,
        km: 347,
        state: "charging",
        endsAt: ENDS,
        limit: "80",
        inside: "24.9",
        alert: { text: "Portière ouverte", extra: 1 },
        freshness: "En ligne",
        offline: false,
      }),
    ).toBe(
      "Tesla — 70 %, 347 km, En charge, pleine à 06:10, limite 80 % ; habitacle 24.9° ; Portière ouverte et 1 autre alerte ; En ligne — ouvrir la page Tesla",
    );
  });

  it("omits what is missing, says « Hors ligne » when the source is lost", () => {
    expect(
      spokenTesla({
        level: 70,
        km: null,
        state: "disconnected",
        endsAt: null,
        limit: null,
        inside: "unavailable",
        alert: null,
        freshness: null,
        offline: true,
      }),
    ).toBe("Tesla — 70 %, Débranchée ; Hors ligne — ouvrir la page Tesla");
  });
});

describe("commandStatus (Story 12.2, AD-19b)", () => {
  it("waking is never a failure: « Réveil de la voiture… » while asleep and pending", () => {
    expect(commandStatus({ pending: true, failed: false, asleep: true })).toBe(
      "Réveil de la voiture…",
    );
  });

  it("awake and pending: « Envoi… »", () => {
    expect(commandStatus({ pending: true, failed: false, asleep: false })).toBe(
      "Envoi…",
    );
  });

  it("timed out: « Voiture injoignable » (Nielsen 9)", () => {
    expect(commandStatus({ pending: false, failed: true, asleep: true })).toBe(
      "Voiture injoignable",
    );
  });

  it("nothing in flight: no status", () => {
    expect(
      commandStatus({ pending: false, failed: false, asleep: false }),
    ).toBeNull();
  });
});

describe("chargeAction (Story 12.3, D3)", () => {
  it("charging → « Arrêter », paused → « Lancer »", () => {
    expect(chargeAction({ state: "charging", cable: "on" })).toEqual({
      action: "stop",
      reason: null,
    });
    expect(chargeAction({ state: "starting", cable: "on" }).action).toBe(
      "stop",
    );
    expect(chargeAction({ state: "stopped", cable: "on" })).toEqual({
      action: "start",
      reason: null,
    });
  });

  it("unplugged: no gesture, and the sentence that says why (Nielsen 9)", () => {
    const unplugged = {
      action: null,
      reason: "Branchez la voiture pour charger",
    };
    expect(chargeAction({ state: "disconnected", cable: "off" })).toEqual(
      unplugged,
    );
    expect(chargeAction({ state: "stopped", cable: "off" })).toEqual(unplugged);
  });

  it("complete, no power or unknown: no gesture (it would do nothing)", () => {
    for (const state of ["complete", "no_power", "unavailable", null])
      expect(chargeAction({ state, cable: "on" })).toEqual({
        action: null,
        reason: null,
      });
  });
});

describe("lockGesture (Story 12.4, FR-T5)", () => {
  it("unlocked or open → « Verrouiller » offered", () => {
    expect(lockGesture("unlocked")).toEqual({ canLock: true, note: null });
    expect(lockGesture("open")).toEqual({ canLock: true, note: null });
  });

  it("locked → no gesture at all (never an unlock)", () => {
    expect(lockGesture("locked")).toEqual({ canLock: false, note: null });
  });

  it("locking / jammed in words, no gesture", () => {
    expect(lockGesture("locking")).toEqual({
      canLock: false,
      note: "Verrouillage…",
    });
    expect(lockGesture("jammed")).toEqual({
      canLock: false,
      note: "Verrou bloqué",
    });
  });

  it("unknown → nothing", () => {
    for (const s of ["unavailable", "unknown", "unlocking", null])
      expect(lockGesture(s)).toEqual({ canLock: false, note: null });
  });
});

describe("chargingLabelShort (Story 13.3, the 292px card)", () => {
  it("shortens only the three labels too wide for the narrow card", () => {
    expect(chargingLabelShort("starting")).toBe("Démarrage");
    expect(chargingLabelShort("complete")).toBe("Chargée");
    expect(chargingLabelShort("no_power")).toBe("Sans courant");
    for (const s of ["charging", "disconnected", null, "weird"])
      expect(chargingLabelShort(s)).toBe(chargingLabel(s));
  });
});
