import { isConfigured } from "../hakit";
import {
  lights,
  LIGHTS_PAGE_FLOORS,
  type EntityEntry,
  type Floor,
} from "../entities";
import { PageHeader } from "../ui/PageHeader";
import { BulbIcon } from "../ui/SectionIcons";
import { LightCard } from "../widgets/LightCard";
import { useLightsGroup } from "../widgets/useLightsGroup";
import { litLabel } from "../widgets/light-format";

/** Floor headings of the page (mock v3 wording, not the home's « RDC »). */
const FLOOR_TITLE: Record<Floor, string> = {
  rdc: "Rez-de-chaussée",
  etage1: "Étage",
};

/** VoiceOver name of each floor's « Éteindre l'étage » (two cells, two names). */
const FLOOR_OFF_NAME: Record<Floor, string> = {
  rdc: "Éteindre le rez-de-chaussée",
  etage1: "Éteindre l'étage",
};

/** Columns of a floor row (UX-DR35): the 4th cell is the floor command. */
const COLUMNS = 4;

/**
 * LightsDetail — `/lumieres` (Story 13.4, FR-H4, UX-DR35, mock v3 « Page
 * Lumières »), opened by the lights summary tile under « Ambiance ».
 *
 * Header: « ‹ Accueil », « Lumières », the count in words and « Tout
 * éteindre » for the whole house (the same group action as the tile, the same
 * toast). Then one row per floor, RDC first, each a 4-column grid of
 * `LightCard`s — ONLY the configured lights (D2: no empty card for a room the
 * config does not list; a floor without lights has no row).
 *
 * « Tout l'étage » (D3) takes the 4th cell of a floor that has 2 or 3 lights:
 * with 1 it would duplicate the card's big button; with 4 there is no 4th
 * cell left (the mock's RDC row has none either). Only « Éteindre l'étage » —
 * no « Veilleuse 10 % » (a suggestion the mock left unvalidated).
 *
 * Never a page scroll: measured in WebKit with 4 + 3 lights, every one
 * dimmable and tintable, two of them kids' (`LightsDetail.layout.test.tsx`).
 */
export function LightsDetail() {
  if (!isConfigured) {
    return (
      <div className="flex h-full flex-col gap-2">
        <PageHeader title="Lumières" icon={<BulbIcon size={20} />} />
        <p className="text-meta text-text-muted">Lumières non configurées.</p>
      </div>
    );
  }
  return <LightsDetailContent />;
}

/** The configured page (rendered under the HA provider only). */
export function LightsDetailContent() {
  const all = lights();
  const { litCount, allStale, turnOff } = useLightsGroup(all);
  const floors = LIGHTS_PAGE_FLOORS.map((floor) => ({
    floor,
    entries: all.filter((l) => l.floor === floor),
  })).filter((f) => f.entries.length > 0);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-grid-gap">
      <PageHeader
        title="Lumières"
        icon={
          <span className="text-accent-lights">
            <BulbIcon size={20} />
          </span>
        }
        right={
          <>
            <span className="text-meta tabular-nums text-accent-lights">
              {allStale ? "Hors ligne" : litLabel(litCount)}
            </span>
            <button
              type="button"
              disabled={allStale || litCount === 0}
              onClick={() => turnOff("Lumières éteintes")}
              aria-label="Éteindre toutes les lumières"
              className="inline-flex min-h-[48px] items-center gap-2 rounded-sm border border-accent-lights/45 bg-accent-lights/15 px-3 text-label font-semibold text-accent-lights disabled:opacity-40"
            >
              <BulbIcon size={16} />
              Tout éteindre
            </button>
          </>
        }
      />
      <div className="flex min-h-0 flex-1 flex-col gap-grid-gap">
        {floors.map(({ floor, entries }) => (
          <section
            key={floor}
            data-testid="lights-floor"
            data-floor={floor}
            className="flex flex-col gap-2"
          >
            <h2 className="text-caption font-bold uppercase tracking-[0.08em] text-text-muted">
              {FLOOR_TITLE[floor]}
            </h2>
            <div className="grid grid-cols-4 items-start gap-tile-gap">
              {entries.map((l) => (
                <LightCard key={l.entityId} entry={l} />
              ))}
              {entries.length >= 2 && entries.length < COLUMNS ? (
                <FloorCell floor={floor} entries={entries} />
              ) : null}
            </div>
          </section>
        ))}
      </div>
      {/* Stable from the first render (12.4 pattern): « Tout éteindre » and
          « Éteindre l'étage » are announced by their result (review P2). */}
      <span role="status" className="sr-only">
        {`Lumières : ${(allStale ? "Hors ligne" : litLabel(litCount)).toLowerCase()}`}
      </span>
      <p className="flex-none text-meta text-text-muted">
        Les paliers et les teintes n'apparaissent que si la lampe les supporte.
      </p>
    </div>
  );
}

/** « Tout l'étage » (D3): the group action on one floor's lights. */
function FloorCell({
  floor,
  entries,
}: {
  floor: Floor;
  entries: readonly EntityEntry[];
}) {
  const { litCount, allStale, turnOff } = useLightsGroup(entries);
  return (
    <div className="flex flex-col gap-2.5 rounded-md border border-accent-lights/35 bg-accent-lights/10 px-3 py-2.5">
      <span className="text-label font-bold text-text">Tout l'étage</span>
      <button
        type="button"
        disabled={allStale || litCount === 0}
        onClick={() => turnOff(`${FLOOR_TITLE[floor]} éteint`)}
        aria-label={FLOOR_OFF_NAME[floor]}
        className="inline-flex min-h-[56px] items-center justify-center rounded-md border border-accent-lights/55 bg-accent-lights/20 text-label font-bold text-accent-lights disabled:opacity-40"
      >
        Éteindre l'étage
      </button>
    </div>
  );
}
