import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { TopBar } from "../ui/TopBar";

/**
 * Shared WebKit layout harness (Story 13.1, extracted in 13.6 when the guard
 * grew from the home to /meteo and /agenda). Used by `*.layout.test.tsx`
 * only, under `vitest.layout.config.ts` (real WebKit, compiled Tailwind).
 *
 * The frame only; the measures live in `kiosk-measure.ts` (a component file
 * exports components only — fast-refresh lint rule).
 */

/**
 * Mirrors KioskShell (App.tsx): the fixed 1024×748 visible viewport and the
 * stage with its padding, gap, `overflow-hidden` and the TopBar, then the
 * page under test.
 */
export function KioskFrame({
  children,
  path = "/",
}: {
  children: ReactNode;
  path?: string;
}) {
  return (
    <MemoryRouter initialEntries={[path]}>
      <main className="fixed top-0 left-0 flex h-[748px] w-[1024px] items-center justify-center overflow-hidden">
        <div
          data-testid="stage"
          className="relative flex h-full w-full max-w-[1024px] flex-col gap-grid-gap overflow-hidden p-6 text-text"
        >
          <TopBar />
          {children}
        </div>
      </main>
    </MemoryRouter>
  );
}
