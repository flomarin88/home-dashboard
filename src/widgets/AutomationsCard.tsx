import { useNavigate } from "react-router-dom";
import { automationsConfig } from "../entities";
import { SectionCard } from "../ui/SectionCard";
import { AutomationIcon } from "../ui/SectionIcons";
import { AutomationRow } from "./AutomationRow";
import { HOME_AUTOMATIONS_MAX } from "./centre-column";

/**
 * AutomationsCard (Story 13.3, AC 5) — under the scenes in the home's centre
 * column, taking the rest of its height (`flex-1`). Up to N rows in the
 * config's order; « Tout voir › » opens `/automatisations` (all of them, and
 * every scene with what it does). Absent when no automation is configured.
 */
export function AutomationsCard() {
  const navigate = useNavigate();
  const automations = automationsConfig().slice(0, HOME_AUTOMATIONS_MAX);
  if (automations.length === 0) return null;
  return (
    <SectionCard
      title="Automatisations"
      icon={<AutomationIcon />}
      className="min-h-0 flex-1"
      right={
        <button
          type="button"
          onClick={() => navigate("/automatisations")}
          className="-my-3 inline-flex min-h-[44px] shrink-0 items-center text-meta font-semibold text-text-muted"
        >
          Tout voir ›
        </button>
      }
    >
      <ul className="flex flex-col gap-tile-gap">
        {automations.map((a) => (
          <AutomationRow key={a.entityId} automation={a} />
        ))}
      </ul>
    </SectionCard>
  );
}
