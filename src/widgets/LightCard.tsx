import type { EntityEntry } from "../entities";
import { BulbIcon } from "../ui/SectionIcons";
import { useLight, nearestPresetKey, BRIGHTNESS_STEPS } from "./useLight";

/** The palier closest to the current brightness (the selected one), or null. */
function nearestStep(pct: number | null): number | null {
  if (pct == null) return null;
  let best: number = BRIGHTNESS_STEPS[0];
  for (const s of BRIGHTNESS_STEPS)
    if (Math.abs(s - pct) < Math.abs(best - pct)) best = s;
  return best;
}

/**
 * LightCard (Story 13.4, AC 4, mock v3 « Page Lumières ») — one light on the
 * `/lumieres` page, over `useLight` (the 2.3 / 2.4 logic, unchanged): on/off
 * through `useOptimisticControl` + `lightModel` (the shared pending layer, so
 * « Tout éteindre » flips it at once and its own timer reads « Échec » if HA
 * does not follow), brightness and tint through optimistic attribute overlays.
 *
 * Name and state in words on top (« Allumée · 75 % », « Éteinte », « Échec »);
 * a BIG button (56px, 64px for a kid's room — NFR2) that turns it on or off;
 * then, ONLY if `supported_color_modes` allows it, 4 paliers (D4) and the
 * « Chaude / Neutre / Froide » tints — 48px, 56px for a kid's room (the mock
 * left the tints at 48: NFR2 covers every control of the card). Off, they dim
 * and disable. On, the card wears the amber accent and glow (`.lamp-on`).
 * Socket lost / unavailable (AD-6): dashed, « Hors ligne », no control.
 */
export function LightCard({ entry }: { entry: EntityEntry }) {
  const c = useLight(entry);
  const kid = entry.kid === true;

  if (c.isStale) {
    return (
      <div
        data-domain="lights"
        className="flex flex-col gap-2 rounded-md border border-dashed border-stale bg-tile-fill px-3 py-2.5 text-stale-text"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-label font-semibold">{c.label}</span>
          <span className="shrink-0 text-meta">Hors ligne</span>
        </div>
      </div>
    );
  }

  const status = c.failed
    ? "Échec"
    : !c.on
      ? "Éteinte"
      : c.brightnessPct != null && c.supportsBrightness
        ? `Allumée · ${c.brightnessPct} %`
        : "Allumée";
  const step = c.on ? nearestStep(c.brightnessPct) : null;
  const preset = c.on ? nearestPresetKey(c) : null;
  const control = kid ? "min-h-[56px]" : "min-h-[48px]";

  return (
    <div
      data-domain="lights"
      className={`flex flex-col gap-2 rounded-md border px-3 py-2.5 ${
        c.on
          ? "border-accent-lights/45 bg-accent-lights/15 shadow-[0_0_20px_rgba(255,178,62,0.15)]"
          : "border-tile-border bg-tile-fill"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-label font-semibold text-text">
          {c.label}
        </span>
        <span
          className={`shrink-0 text-meta tabular-nums ${
            c.failed
              ? "font-semibold text-security-alert"
              : c.on
                ? "text-accent-lights"
                : "text-text-muted"
          }`}
        >
          {status}
        </span>
      </div>

      <button
        type="button"
        onClick={c.toggle}
        aria-label={c.on ? `Éteindre ${c.label}` : `Allumer ${c.label}`}
        className={`inline-flex ${kid ? "min-h-[64px]" : "min-h-[56px]"} items-center justify-center gap-2 rounded-md border text-title font-bold ${
          c.on
            ? "border-accent-lights/55 bg-accent-lights/20 text-accent-lights"
            : "border-tile-border bg-tile-fill text-text"
        }`}
      >
        <BulbIcon size={18} />
        {c.on ? "Éteindre" : "Allumer"}
      </button>

      {c.supportsBrightness ? (
        <div
          role="group"
          aria-label="Intensité"
          className={`grid grid-cols-4 gap-1.5 ${c.on ? "" : "opacity-30"}`}
        >
          {BRIGHTNESS_STEPS.map((s) => (
            <button
              key={s}
              type="button"
              disabled={!c.on}
              aria-label={`${s} %`}
              aria-pressed={step === s}
              onClick={() => c.setBrightness(s)}
              className={`${control} rounded-sm border text-meta font-semibold tabular-nums ${
                step === s
                  ? "border-accent-lights/55 bg-accent-lights/20 text-accent-lights"
                  : "border-tile-border bg-tile-fill text-text"
              }`}
            >
              {s} %
            </button>
          ))}
        </div>
      ) : null}

      {c.supportsColorTemp ? (
        <div
          role="group"
          aria-label="Teinte"
          className={`grid grid-cols-3 gap-1.5 ${c.on ? "" : "opacity-30"}`}
        >
          {c.presets.map((p) => (
            <button
              key={p.key}
              type="button"
              disabled={!c.on}
              aria-pressed={preset === p.key}
              onClick={() => c.setColorTemp(p.kelvin)}
              className={`${control} rounded-sm border text-meta font-semibold ${
                preset === p.key
                  ? "border-accent-lights/55 bg-accent-lights/20 text-accent-lights"
                  : "border-tile-border bg-tile-fill text-text"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
