import { HOME_COLUMNS } from "../pages/home-columns";
import { hasCentreColumn } from "../widgets/centre-column";
import { Skeleton } from "./Skeleton";

const CARD =
  "flex min-h-0 flex-col gap-tile-gap rounded-lg border border-card-border bg-card-fill p-4 shadow-card backdrop-blur-glass";
const HEADING = <Skeleton className="mb-[2px] h-[18px] w-24" />;

/**
 * Shown by `HakitProvider` while HA is connecting (data zones only). It mirrors
 * the REAL home (`HomeByDomain`, Story 13.3 pays TD-12): 2 or 3 columns by the
 * same rule — the scenes / automations CONFIG, never HA state — so
 * connecting → connected has no layout jump.
 *
 * Heights measured in WebKit on 2026-11-29 / 2026-11-30
 * (`HomeByDomain.layout.test.tsx`): A/C 162, room row 72 (13.4), lights
 * summary 66 under the Ambiance card (13.4); Tesla card 211 (2 columns) / 281
 * (narrow, 3 columns), Extérieur 132; Maison tiles 129 · 56 (2 columns) or
 * 59 · 56 (compact, 3 columns) — the light left Maison in 13.4; scenes card
 * 314 (2×3 buttons of 76), automation row 62. Approximate by nature: the fonts differ on the iPad. Outside the
 * provider, so no HA hooks. Never blank (NFR4/AD-6).
 */
export function ConnectingZones() {
  const three = hasCentreColumn();
  return (
    <div
      data-testid="connecting-grid"
      className={`grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] gap-grid-gap ${HOME_COLUMNS[three ? 3 : 2]}`}
    >
      <div
        data-testid="connecting-col"
        className="flex min-h-0 flex-col gap-tile-gap"
      >
        <div className={`${CARD} flex-1`}>
          {HEADING}
          <Skeleton className="h-[162px] w-full rounded-md" />
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-[72px] w-full rounded-md" />
          ))}
        </div>
        <Skeleton className="h-[66px] w-full flex-none rounded-md" />
      </div>

      {three ? (
        <div
          data-testid="connecting-col"
          className="flex min-h-0 flex-col gap-grid-gap"
        >
          <div className={`${CARD} h-[314px] flex-none`}>
            {HEADING}
            <div className="grid grid-cols-2 gap-tile-gap">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-[76px] w-full rounded-lg" />
              ))}
            </div>
          </div>
          <div className={`${CARD} flex-1`}>
            {HEADING}
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-[62px] w-full rounded-md" />
            ))}
          </div>
        </div>
      ) : null}

      <div
        data-testid="connecting-col"
        className="flex min-h-0 flex-col gap-grid-gap"
      >
        <Skeleton
          className={`w-full flex-none rounded-lg ${three ? "h-[281px]" : "h-[211px]"}`}
        />
        <Skeleton className="h-[132px] w-full flex-none rounded-lg" />
        <div className={`${CARD} flex-1`}>
          {HEADING}
          {three ? (
            <div className="grid grid-cols-2 items-start gap-tile-gap">
              <Skeleton className="h-[59px] w-full rounded-md" />
              <Skeleton className="h-14 w-full rounded-md" />
            </div>
          ) : (
            <div className="grid grid-cols-2 items-start gap-tile-gap">
              <Skeleton className="h-[129px] w-full rounded-md" />
              <Skeleton className="h-14 w-full rounded-md" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
