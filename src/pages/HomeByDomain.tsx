import { RoomRow } from "../widgets/RoomRow";
import { VacuumTile } from "../widgets/VacuumTile";
import { ClimateTile } from "../widgets/ClimateTile";
import { LightsSummaryTile } from "../widgets/LightsSummaryTile";
import { PlantTile } from "../widgets/PlantTile";
import { OutdoorCard } from "../widgets/OutdoorCard";
import { TeslaCard } from "../widgets/TeslaCard";
import { lights, vacuum, climate, type RoomId } from "../entities";
import { SectionCard } from "../ui/SectionCard";
import { ThermometerIcon, HouseIcon } from "../ui/SectionIcons";
import { HOME_COLUMNS } from "./home-columns";
import { ScenesCard } from "../widgets/ScenesCard";
import { AutomationsCard } from "../widgets/AutomationsCard";
import { hasCentreColumn } from "../widgets/centre-column";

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
 *   under the card, the row of summary tiles (Story 13.4, D1: mock v3) — the
 *   lights tile, full width until the shutters tile of 13.5 shares the row;
 * - centre « Scènes & automatisations » (Story 13.3): the scenes card, then the
 *   automations card (`flex-1`). Present only when the CONFIG lists a scene or
 *   an automation (`hasCentreColumn`, never HA state: no jump at connection);
 *   otherwise the grid stays at 2 columns rather than showing an empty hole
 *   (decision D1 of 13.1). The config ships empty until Florian's Task 0;
 * - right: the « Tesla » card (Story 12.1, UX-DR38 — read-only, one button to
 *   `/tesla`), then the « Extérieur » camera card (Story 4.2, UX-DR39 — state and
 *   battery only, never an image; hidden without a mapped camera), then
 *   « Maison »: vacuum and watering (moved out of the top bar), 2 columns; the
 *   light left it for the summary tile in 13.4. « Maison » takes the rest of
 *   the height (`flex-1`). In 3 columns the right column is 292px (D1 of 13.3,
 *   mock v3): the Tesla card goes `narrow` and the Maison tiles go compact.
 *
 * Coming next: the shutters summary tile and page (13.5), beside the lights.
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
  const hasLights = lights().length > 0;
  const three = hasCentreColumn();

  return (
    <div
      data-testid="home-grid"
      className={`grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] gap-grid-gap ${HOME_COLUMNS[three ? 3 : 2]}`}
    >
      {/* Left column: the Ambiance card, then the summary-tile row at the tile
          gap (10px, not the 14px grid gap): lever 2 of 13.4 (D1), measured. */}
      <div
        data-testid="home-col"
        className="flex min-h-0 flex-col gap-tile-gap"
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
        {hasLights ? (
          <div className="grid grid-cols-2 gap-tile-gap">
            <LightsSummaryTile />
          </div>
        ) : null}
      </div>

      {three ? (
        <div
          data-testid="home-col"
          className="flex min-h-0 flex-col gap-grid-gap"
        >
          <ScenesCard />
          <AutomationsCard />
        </div>
      ) : null}

      <div
        data-testid="home-col"
        className="flex min-h-0 flex-col gap-grid-gap"
      >
        <TeslaCard narrow={three} />
        <OutdoorCard />
        <SectionCard
          title="Maison"
          icon={<HouseIcon />}
          className="min-h-0 flex-1"
        >
          {/* Vacuum and watering on ONE row (Story 12.1, D1; the light left for
              the summary tile in 13.4), which frees the height the Tesla card
              needs at the top of the column. The groceries tile left the home
              on 2026-11-28 (Florian) for the same reason; `/courses` keeps its
              route but has no entry from the configured home any more (D2,
              assumed). Measured in WebKit: nothing paints past a tile edge. */}
          <div className="grid grid-cols-2 items-start gap-tile-gap">
            {vacuumEntry ? (
              <VacuumTile entry={vacuumEntry} compact={three} />
            ) : null}
            <PlantTile />
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
