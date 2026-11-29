import { useEntity } from "@hakit/core";
import type { EntityName } from "@hakit/core";
import type { AutomationRef } from "../entities";
import { useOptimisticControl } from "../hakit/useOptimisticControl";
import { automationModel } from "../state/control-model";
import { SceneGlyph } from "../ui/SectionIcons";
import { automationSpoken, lastRunLabel } from "./automation-format";

/**
 * AutomationRow (Story 13.3, AC 5, 6, 11) — one automation: icon, name, the
 * last run (D3: « Dernière : hier 23:41 », HA has no « next run »), and the
 * « Active » / « Suspendue » pill. Shared by the home card and the page
 * (`description` adds the config's sentence on the page).
 *
 * The pill goes through `useOptimisticControl` + `automationModel` (AD-5,
 * AD-11): it flips at once, reverts and reads « Échec » if HA does not confirm
 * within 5 s. No undo toast (D4): a second tap reverts. Socket lost or entity
 * unavailable / missing → pill disabled, « Indisponible » (AD-6). 44px target.
 */
export function AutomationRow({
  automation,
  description = false,
}: {
  automation: AutomationRef;
  description?: boolean;
}) {
  const id = automation.entityId as EntityName;
  const entity = useEntity(id, { returnNullIfNotFound: true });
  const { displayState, send, isStale, failed } = useOptimisticControl(
    id,
    automationModel,
  );
  const state =
    !isStale && (displayState === "on" || displayState === "off")
      ? displayState
      : null;
  const active = state === "on";
  const secondary = failed
    ? "Échec"
    : lastRunLabel(entity?.attributes.last_triggered);

  return (
    <li className="flex min-h-[60px] shrink-0 items-center gap-2.5 rounded-md border border-tile-border bg-tile-fill px-2.5 py-2">
      <span className="shrink-0 text-text-muted">
        <SceneGlyph icon={automation.icon} size={18} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-label font-semibold text-text">
          {automation.label}
        </span>
        {description ? (
          <span className="text-meta text-text-muted">
            {automation.description}
          </span>
        ) : null}
        <span
          className={`truncate text-meta tabular-nums ${failed ? "font-semibold text-security-alert" : "text-text-muted"}`}
        >
          {secondary}
        </span>
      </span>
      <button
        type="button"
        disabled={state === null}
        onClick={() => send(active ? "off" : "on")}
        aria-label={automationSpoken(automation.label, state)}
        className={`inline-flex min-h-[44px] shrink-0 items-center rounded-full border px-3 text-meta font-bold disabled:opacity-40 ${
          active
            ? "border-security-ok/50 bg-security-ok/10 text-security-ok"
            : "border-tile-border bg-tile-fill text-text-muted"
        }`}
      >
        {state === null ? "Indisponible" : active ? "Active" : "Suspendue"}
      </button>
      <span role="status" className="sr-only">
        {failed ? `${automation.label} : échec` : ""}
      </span>
    </li>
  );
}
