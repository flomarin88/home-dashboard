import { isConfigured } from "../hakit";
import { automationsConfig, scenesConfig } from "../entities";
import { PageHeader } from "../ui/PageHeader";
import { SectionCard } from "../ui/SectionCard";
import { AutomationIcon, SceneIcon } from "../ui/SectionIcons";
import { AutomationRow } from "../widgets/AutomationRow";
import { SceneButton } from "../widgets/SceneButton";

/**
 * AutomationsDetail — `/automatisations` (Story 13.3, AC 7, UX-DR36, mock v3
 * « Page Scènes & automatisations »), opened by « Tout voir › » on the home.
 *
 * Left: EVERY automation, each with its sentence, its last run (D3) and the
 * same « Active » / « Suspendue » pill as the home (same component, same
 * model). Right: every scene with what it does — a parent knows what a tap
 * triggers before tapping — tappable as on the home.
 *
 * Never a page scroll (kiosk invariant): if Florian's real list outgrows a
 * card, THAT card's list scrolls. Six scenes with two-line sentences fit
 * without it (WebKit, 2026-11-29: hence the 8px gap of the scene list). Mounted by the router only when a list is
 * not empty (`App.tsx`); the guard below covers a direct visit anyway.
 */
export function AutomationsDetail() {
  const automations = automationsConfig();
  const scenes = scenesConfig();
  if (!isConfigured || (automations.length === 0 && scenes.length === 0)) {
    return (
      <div className="flex h-full flex-col gap-2">
        <AutomationsHeader />
        <p className="text-meta text-text-muted">
          Scènes et automatisations non configurées.
        </p>
      </div>
    );
  }
  return <AutomationsDetailContent />;
}

/** The configured page (rendered under the HA provider only). */
export function AutomationsDetailContent() {
  const automations = automationsConfig();
  const scenes = scenesConfig();
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-grid-gap">
      <AutomationsHeader />
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_300px] grid-rows-[minmax(0,1fr)] gap-grid-gap">
        <SectionCard
          title="Automatisations"
          icon={<AutomationIcon />}
          className="flex min-h-0 flex-col"
        >
          {automations.length > 0 ? (
            <ul
              data-testid="automations-list"
              className="flex min-h-0 flex-1 flex-col gap-tile-gap overflow-y-auto"
            >
              {automations.map((a) => (
                <AutomationRow key={a.entityId} automation={a} description />
              ))}
            </ul>
          ) : (
            <p className="flex-1 text-meta text-text-muted">
              Aucune automatisation affichée.
            </p>
          )}
          <p className="mt-3 flex-none text-meta text-text-muted">
            Suspendre une automatisation coupe ses déclenchements jusqu'à
            réactivation. Les créer et les modifier se fait dans Home Assistant.
          </p>
        </SectionCard>
        <SectionCard
          title="Scènes · ce qu'elles font"
          icon={<SceneIcon />}
          className="flex min-h-0 flex-col"
        >
          {scenes.length > 0 ? (
            <div
              data-testid="scenes-list"
              className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto"
            >
              {scenes.map((s) => (
                <SceneButton key={s.entityId} scene={s} description />
              ))}
            </div>
          ) : (
            <p className="text-meta text-text-muted">Aucune scène affichée.</p>
          )}
        </SectionCard>
      </div>
    </div>
  );
}

function AutomationsHeader() {
  return (
    <PageHeader
      title="Scènes & automatisations"
      icon={<AutomationIcon size={20} />}
    />
  );
}
