import { RoomRow } from "../widgets/RoomRow";
import { VacuumTile } from "../widgets/VacuumTile";
import { ClimateTile } from "../widgets/ClimateTile";
import { LightTile } from "../widgets/LightTile";
import { PlantTile } from "../widgets/PlantTile";
import { OutdoorCard } from "../widgets/OutdoorCard";
import { TeslaCard } from "../widgets/TeslaCard";
import { lights, vacuum, climate, type RoomId } from "../entities";
import { SectionCard } from "../ui/SectionCard";
import { ThermometerIcon, HouseIcon } from "../ui/SectionIcons";
import { HOME_COLUMNS } from "./home-columns";

/** Ambiance rows, upstairs first then the Salon (mock v3). */
const AMBIANCE_ROOMS: readonly RoomId[] = [
  "chambre_parents",
  "gaspard",
  "nathan",
  "salon",
];

/**
 * HomeByDomain (Story 13.1) — the configured home, organised by DOMAIN
 * (direction B, UX-DR11 as amended by the SCP of 2026-11-27). Replaces the
 * floor-grouped rows (TD-8, closed).
 *
 * Columns, picked from the literal `HOME_COLUMNS` table by how many are present:
 * - left « Ambiance » (312px): the A/C tile, then one compact `RoomRow` per room;
 * - centre « Scènes & automatisations »: ABSENT until 13.3 — the grid stays at 2
 *   columns rather than showing an empty hole (decision D1);
 * - right: the « Tesla » card (Story 12.1, UX-DR38 — read-only, one button to
 *   `/tesla`), then the « Extérieur » camera card (Story 4.2, UX-DR39 — state and
 *   battery only, never an image; hidden without a mapped camera), then
 *   « Maison »: vacuum, the mapped lights (full `LightTile` until
 *   13.4 brings the summary tile + `/lumieres`, decision D2), watering (moved
 *   out of the top bar). « Maison » takes the rest of the height (`flex-1`).
 *
 * Coming next, each as a card in this frame: trend + gap colour on the rows
 * (13.2), scenes (13.3), lights / shutters summary tiles and pages (13.4, 13.5).
 * No placeholder for any of them: an empty « bientôt » card is noise on a
 * glance screen and would have to be measured against the height budget anyway.
 *
 * Height: the whole page must fit the iPad's 1024×748 viewport with NO scroll.
 * Columns are NOT `overflow-hidden` — an overflow must show (and fail the
 * WebKit layout test, `HomeByDomain.layout.test.tsx`), never be clipped
 * silently; the stage keeps its own `overflow-hidden`. Rendered only under the
 * HA provider, so it may use hooks.
 */
export function HomeByDomain() {
  const vacuumEntry = vacuum();
  const climateEntry = climate();
  const lightEntries = lights();

  return (
    <div
      data-testid="home-grid"
      className={`grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] gap-grid-gap ${HOME_COLUMNS[2]}`}
    >
      <div
        data-testid="home-col"
        className="flex min-h-0 flex-col gap-grid-gap"
      >
        <SectionCard
          title="Ambiance"
          icon={<ThermometerIcon />}
          className="min-h-0 flex-1"
        >
          <div className="flex flex-col gap-tile-gap">
            {climateEntry ? <ClimateTile entry={climateEntry} /> : null}
            {AMBIANCE_ROOMS.map((id) => (
              <RoomRow key={id} room={id} />
            ))}
          </div>
        </SectionCard>
      </div>

      <div
        data-testid="home-col"
        className="flex min-h-0 flex-col gap-grid-gap"
      >
        <TeslaCard />
        <OutdoorCard />
        <SectionCard
          title="Maison"
          icon={<HouseIcon />}
          className="min-h-0 flex-1"
        >
          {/* 3 columns (Story 12.1, D1): vacuum, light and watering on ONE row,
              which frees the height the Tesla card needs at the top of the
              column. The groceries tile left the home on 2026-11-28 (Florian)
              for the same reason; `/courses` keeps its route but has no entry
              from the configured home any more (D2, assumed). Each tile is
              ~199px wide: measured in WebKit, nothing paints past its edge. */}
          <div className="grid grid-cols-3 items-start gap-tile-gap">
            {vacuumEntry ? <VacuumTile entry={vacuumEntry} /> : null}
            {lightEntries.map((l) => (
              <LightTile key={l.entityId} entry={l} />
            ))}
            <PlantTile />
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
