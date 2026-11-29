import { scenesConfig } from "../entities";
import { SectionCard } from "../ui/SectionCard";
import { SceneIcon } from "../ui/SectionIcons";
import { SceneButton } from "./SceneButton";
import { HOME_SCENES_MAX } from "./centre-column";

/**
 * ScenesCard (Story 13.3, AC 3) — top of the home's centre column: up to six
 * scene buttons in a 2-column grid, in the config's order. Absent when no
 * scene is configured (the config ships empty until Florian's Task 0).
 */
export function ScenesCard() {
  const scenes = scenesConfig().slice(0, HOME_SCENES_MAX);
  if (scenes.length === 0) return null;
  return (
    <div data-testid="scenes-card" className="flex-none">
      <SectionCard title="Scènes" icon={<SceneIcon />}>
        <div className="grid grid-cols-2 gap-tile-gap">
          {scenes.map((s) => (
            <SceneButton key={s.entityId} scene={s} />
          ))}
        </div>
      </SectionCard>
    </div>
  );
}
