import { teslaLockModel } from "./control-model";

/**
 * Compile-time guard (Story 12.4, FR-T5), kept OUT of the test files so that
 * `npm run typecheck` checks it (the app tsconfig excludes `*.test.ts`):
 * the lock model's only target is « locked ». If someone widens it to admit
 * "unlocked", the `@ts-expect-error` below becomes unused and the typecheck
 * fails. Never called, never imported: nothing ships.
 */
export function lockModelAdmitsOnlyLocked(): void {
  // @ts-expect-error — "unlocked" is not a target of the lock model, by construction.
  teslaLockModel.isConverged("unlocked", "unlocked");
}
