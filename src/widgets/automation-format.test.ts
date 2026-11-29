import { describe, it, expect } from "vitest";
import { lastRunLabel, automationSpoken } from "./automation-format";

// Local times (the suite runs in Europe/Paris, like the kiosk).
const now = new Date(2026, 10, 29, 14, 32);
const iso = (d: Date) => d.toISOString();

describe("lastRunLabel (Story 13.3, D3: « Dernière : … » only)", () => {
  it("today → the time alone", () => {
    expect(lastRunLabel(iso(new Date(2026, 10, 29, 8, 5)), now)).toBe(
      "Dernière : 08:05",
    );
  });

  it("yesterday → « hier HH:MM »", () => {
    expect(lastRunLabel(iso(new Date(2026, 10, 28, 23, 41)), now)).toBe(
      "Dernière : hier 23:41",
    );
  });

  it("earlier → the day and month", () => {
    expect(lastRunLabel(iso(new Date(2026, 10, 12, 7, 0)), now)).toBe(
      "Dernière : 12 nov.",
    );
  });

  it.each([null, undefined, "", "not a date", 42])(
    "never triggered (%s) → « Jamais déclenchée »",
    (raw) => {
      expect(lastRunLabel(raw, now)).toBe("Jamais déclenchée");
    },
  );

  it("a run in the future (clock skew) reads as today, never as « demain »", () => {
    expect(lastRunLabel(iso(new Date(2026, 10, 29, 14, 40)), now)).toBe(
      "Dernière : 14:40",
    );
  });
});

describe("automationSpoken (AC 11)", () => {
  it("names the state, then the gesture", () => {
    expect(automationSpoken("Mode vacances", "off")).toBe(
      "Mode vacances : suspendue. Réactiver",
    );
    expect(automationSpoken("Mode vacances", "on")).toBe(
      "Mode vacances : active. Suspendre",
    );
  });

  it("says « indisponible » with no gesture when it cannot act", () => {
    expect(automationSpoken("Mode vacances", null)).toBe(
      "Mode vacances : indisponible",
    );
  });
});
