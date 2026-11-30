import { useNavigate } from "react-router-dom";
import { lights } from "../entities";
import { BulbIcon } from "../ui/SectionIcons";
import { useLightsGroup } from "./useLightsGroup";
import { litLabel } from "./light-format";

/**
 * LightsSummaryTile (Story 13.4, UX-DR35, FR-H4) — the home's lights summary,
 * under the « Ambiance » card (D1: mock v3). The most frequent gesture stays at
 * one tap (« Tout éteindre »), the detail at two (the rest of the tile opens
 * `/lumieres`).
 *
 * Inline form, full width (312px): the tile is alone on its row until the
 * shutters tile of 13.5 joins it (the row is a 2-column grid, `col-span-2`
 * here). Left, ONE navigation button (bulb, « Lumières › », the count in
 * words); right, the group action — 48px, never hidden: disabled when nothing
 * is on, so the tile keeps its footprint (no jump). Socket lost / every light
 * unavailable (AD-6): dashed, « Hors ligne », action disabled; the page still
 * opens (it says the same, per light).
 *
 * The count in words is also spoken through a stable `role="status"` (present
 * from the first render, as in 12.4), so « Tout éteindre » is announced by its
 * result: « Lumières : tout est éteint ».
 */
export function LightsSummaryTile() {
  const navigate = useNavigate();
  const { litCount, allStale, turnOff } = useLightsGroup(lights());
  const count = allStale ? "Hors ligne" : litLabel(litCount);
  const lit = !allStale && litCount > 0;
  const frame = allStale
    ? "border-dashed border-stale text-stale-text"
    : lit
      ? "border-accent-lights/50 bg-accent-lights/10 text-text"
      : "border-tile-border bg-tile-fill text-text";

  return (
    <div
      data-domain="lights"
      data-testid="lights-summary"
      className={`col-span-2 flex items-center gap-2 rounded-md border py-2 pl-1 pr-2 ${frame}`}
    >
      <button
        type="button"
        onClick={() => navigate("/lumieres")}
        aria-label={`Lumières : ${count.toLowerCase()}. Ouvrir la page`}
        className="flex min-h-[48px] min-w-0 flex-1 items-center gap-2 rounded-sm px-2 text-left"
      >
        <span className={`shrink-0 ${allStale ? "" : "text-accent-lights"}`}>
          <BulbIcon size={18} />
        </span>
        <span className="flex min-w-0 flex-col">
          <span
            className={`text-label font-semibold ${allStale ? "" : "text-accent-lights"}`}
          >
            Lumières ›
          </span>
          <span className="text-meta font-bold tabular-nums">{count}</span>
        </span>
      </button>
      <button
        type="button"
        disabled={!lit}
        onClick={() => turnOff("Lumières éteintes")}
        aria-label="Éteindre toutes les lumières"
        className="inline-flex min-h-[48px] shrink-0 items-center rounded-sm border border-accent-lights/45 bg-accent-lights/15 px-3 text-label font-semibold text-accent-lights disabled:opacity-40"
      >
        Tout éteindre
      </button>
      <span role="status" className="sr-only">
        {`Lumières : ${count.toLowerCase()}`}
      </span>
    </div>
  );
}
