/// <reference types="vitest/config" />
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { playwright } from "@vitest/browser-playwright";

// Layout tests (Story 13.1, pays TD-9): real-engine HEIGHT measurements of the
// kiosk pages. Separate from vitest.config.ts, which stays jsdom + `css: false`
// for behaviour tests (fast, in the pre-commit hook).
//
// What changes here, and why each line matters:
// - vitest BROWSER mode, Playwright WebKit only: the kiosk is an iPad running
//   WebKit (Safari 16.6), and Blink measurements prove nothing for it (memory
//   "name the instrument"). Browser mode keeps `vi.mock`, so a page can be
//   rendered configured, with mocked HA data, without a fake HA server (D3).
// - viewport 1024×748: the iPad's visible PWA viewport (not 768).
// - Tailwind compiled + CSS on: without the real utilities every height is 0
//   or wrong and the test would pass on an empty page — the worst outcome.
//
// It is still a GUARD, not proof: desktop WebKit, no SF Pro fonts (on Linux
// CI), not iPadOS 16.6. The on-device check stays due (TD-9).
//
// Run with `npm run test:layout` (CI + deploy, not pre-commit: launching WebKit
// is too slow for every commit — D4). Locally: `npx playwright install webkit`.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Same as vitest.config.ts so `__APP_COMMIT__` is defined.
  define: { __APP_COMMIT__: JSON.stringify("test") },
  // Pre-bundle the lazily imported chart library: discovered mid-run, Vite
  // re-optimises and reloads the test, loading a second React copy
  // ("dispatcher.useContext" null) on every fresh CI runner (13.6).
  optimizeDeps: { include: ["recharts"] },
  test: {
    globals: false,
    include: ["src/**/*.layout.test.tsx"],
    css: true,
    browser: {
      enabled: true,
      headless: true,
      // The time zone must be pinned on the BROWSER context: `test.env.TZ`
      // only reaches the Node side, never WebKit's Intl (code review 13.1).
      provider: playwright({
        contextOptions: { timezoneId: "Europe/Paris", locale: "fr-FR" },
      }),
      instances: [{ browser: "webkit" }],
      viewport: { width: 1024, height: 748 },
      // No screenshot dumps on failure: the assertion messages carry the px.
      screenshotFailures: false,
    },
    // Unconfigured HA env, as in vitest.config.ts: the page under test gets
    // its data from mocks. (The time zone is pinned on the browser context
    // above, not here.)
    env: { VITE_HA_URL: "", VITE_HA_TOKEN: "" },
    server: { deps: { inline: ["@hakit/core", "@hakit/components"] } },
  },
});
