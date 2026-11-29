import { describe, it, expect } from "vitest";

/**
 * FR-T5 guard (Story 12.4): the kiosk may LOCK the car, never unlock or open
 * it — a shared wall screen within children's reach.
 *
 * Honest level: this is a TEST that detects (level 3 of the control scale),
 * not an impossibility. `teslaLockModel` only admits the target « locked »,
 * but HA's lock entity — through `useEntity`, `useService` or the HA token —
 * still exposes `unlock` / `open`. So this reads every source file of `src/`
 * (tests excluded) and forbids the TOKENS, not just one call shape: the word
 * `unlock`, any `.open` / `["open"]` access, a `useService("lock")` handle,
 * computed access on a service object, and `"un"` string building. The
 * detector is itself tested against the bypasses found in review (12.4).
 */
const sources = import.meta.glob(
  ["../**/*.{ts,tsx}", "!../**/*.test.{ts,tsx}"],
  { query: "?raw", import: "default", eager: true },
) as Record<string, string>;

const RULES: { re: RegExp; what: string }[] = [
  { re: /\bunlock\b/, what: "the word « unlock » (call, key, service)" },
  { re: /(\?)?\.open\b/, what: "an .open access" },
  { re: /\[\s*["'`]open["'`]\s*\]/, what: 'a ["open"] access' },
  { re: /useService\(\s*["'`]lock["'`]/, what: 'a useService("lock") handle' },
  { re: /service\s*\??\.?\s*\[/, what: "a computed service[...] access" },
  { re: /["'`]un["'`]\s*\+|`un\$\{/, what: "« un… » built from parts" },
];

/**
 * Code only: comments may say WHY unlocking is excluded. A `//` counts as a
 * comment only at a line start or after whitespace, so a string such as
 * "a//b" or a URL does not hide the rest of its line (review P1-1).
 */
const stripComments = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");

function findUnlockPaths(raw: string): string[] {
  const code = stripComments(raw);
  return RULES.filter(({ re }) => re.test(code)).map(({ what }) => what);
}

describe("the detector itself (review 12.4)", () => {
  it.each([
    'const svc = useService("lock"); svc.open({ target: id });',
    "const { unlock } = entity.service; unlock();",
    "entity.service?.open();",
    'entity.service["unlock"]();',
    'entity.service["un" + "lock"]();',
    "callService({ domain: 'lock', service: `un${x}` });",
    'const req = { domain: "lock", service: "unlock" }; callService(req);',
    'e.service[t === "locked" ? "lock" : "unlock"]();',
    "entity.service.unlock.call(entity);",
    "entity.service\n  .open();",
    'const s = "a//b"; entity.service.unlock();',
  ])("catches %s", (snippet) => {
    expect(findUnlockPaths(snippet)).not.toEqual([]);
  });

  it.each([
    'if (state === "unlocked" || state === "open") return true;',
    "entity.service.lock();",
    "// never unlock: FR-T5\nentity.service.lock();",
    "/* no .open() here */ const x = 1;",
    'const url = "https://example.org/a"; entity.service.lock();',
  ])("lets legitimate code through: %s", (snippet) => {
    expect(findUnlockPaths(snippet)).toEqual([]);
  });
});

describe("no unlock path anywhere in src (FR-T5, Story 12.4)", () => {
  it("reads the real sources, .ts AND .tsx, tests excluded (not vacuous)", () => {
    const files = Object.keys(sources);
    // Vite keys same-folder files as "./x.ts", others as "../dir/x.ts".
    for (const f of [
      "/control-model.ts",
      "/useTeslaControls.ts",
      "/TeslaDetail.tsx",
      "/TeslaCard.tsx",
      "/useOptimisticControl.ts",
    ])
      expect(
        files.some((k) => k.endsWith(f)),
        f,
      ).toBe(true);
    expect(files.some((k) => /\.test\.tsx?$/.test(k))).toBe(false);
    expect(files.filter((k) => k.endsWith(".tsx")).length).toBeGreaterThan(20);
  });

  it("no source unlocks or opens a lock", () => {
    const hits: string[] = [];
    for (const [file, raw] of Object.entries(sources))
      for (const what of findUnlockPaths(raw)) hits.push(`${file}: ${what}`);
    expect(hits).toEqual([]);
  });
});
