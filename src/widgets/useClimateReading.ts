import { useEntity, useHass } from "@hakit/core";
import type { EntityName } from "@hakit/core";
import { climate } from "../entities";
import { isStale } from "../hakit/stale";
import { parseTemp } from "./climate-status";
import type { ClimateReading } from "./room-trend";

/**
 * Read-only view of the upstairs A/C for the home room rows (Story 13.2): the
 * hvac mode, the numeric setpoint (`attributes.temperature`) and staleness.
 * A plain store read — NOT `useClimate`, which wires optimistic controls and
 * services the rows never use. `null` when no climate entity is mapped.
 */
export function useClimateReading(): ClimateReading | null {
  const entry = climate();
  const entity = useEntity((entry?.entityId ?? "unknown") as EntityName, {
    returnNullIfNotFound: true,
  });
  const connected = useHass((s) => s.connectionStatus) === "connected";
  if (!entry) return null;
  const attrs = (entity?.attributes ?? {}) as { temperature?: unknown };
  return {
    mode: entity?.state ?? null,
    setpoint: parseTemp(attrs.temperature as number | string | undefined),
    isStale: isStale(entity?.state, connected),
  };
}
