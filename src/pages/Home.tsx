import { CoursesTile } from "../widgets/CoursesTile";
import { isConfigured } from "../hakit";
import { CommitTag } from "../ui/CommitTag";
import { HomeByDomain } from "./HomeByDomain";

/**
 * Home — the landscape kiosk home page.
 *
 * Content only: the ground + top bar are owned by `KioskShell` (App.tsx).
 * Configured → `HomeByDomain`, the domain columns (direction B, UX-DR11, Story
 * 13.1). Unconfigured → a fallback that still shows the HA-independent Courses
 * tile, so the shell is never blank (AD-6/NFR4). HA widgets render only under
 * the provider.
 */
export function Home() {
  // CommitTag is a fixed, non-interactive build stamp — rendered in both states
  // so the deployed version is always glanceable on the home page.
  return (
    <>
      {isConfigured ? <HomeByDomain /> : <UnconfiguredFallback />}
      <CommitTag />
    </>
  );
}

/**
 * Shown when HA is unconfigured. NutriClaude is an isolated seam (AD-12): the
 * Courses tile has no HA dependency, so it stays visible even when HA is
 * unconfigured — otherwise its "degraded, never blank" contract (AC2/AC7) would
 * be unobservable whenever HA is down.
 */
function UnconfiguredFallback() {
  return (
    <div className="flex flex-col gap-grid-gap">
      <p className="text-meta text-text-muted">Home Assistant non configuré.</p>
      <div className="grid grid-cols-3 gap-tile-gap">
        <CoursesTile />
      </div>
    </div>
  );
}
