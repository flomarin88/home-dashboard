import { automationsConfig, scenesConfig } from "../entities";

/**
 * The home's centre column « Scènes & automatisations » (Story 13.3). Its own
 * module so the card components only export components (Fast Refresh rule).
 */

/** At most 2×3 scene buttons on the home; the rest live on `/automatisations`. */
export const HOME_SCENES_MAX = 6;

/**
 * At most N automation rows on the home, N measured in WebKit under six
 * scenes at the 344px centre width (Task 1 of 13.3, logged in TD-9).
 */
export const HOME_AUTOMATIONS_MAX = 3;

/**
 * The centre column exists when the CONFIG lists a scene or an automation —
 * never decided from HA state, which would make the layout jump at connection
 * (AC 2). Read at render: the config is static.
 */
export function hasCentreColumn(): boolean {
  return scenesConfig().length > 0 || automationsConfig().length > 0;
}
