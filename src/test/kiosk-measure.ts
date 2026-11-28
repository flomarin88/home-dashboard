import { expect } from "vitest";

/**
 * Measures of the shared WebKit layout harness (Story 13.1, extracted in
 * 13.6) — see `kiosk-frame.tsx` for the frame they measure.
 *
 * Every measure works on RECTANGLES, never `scrollHeight`: on WebKit a flex
 * column with overflow:hidden does not report its descendants' overflow in
 * scrollHeight (TD-9: "ovf 0" on the iPad for 56px of real overflow).
 */

export const VIEWPORT_H = 748;
export const VIEWPORT_W = 1024;
export const STAGE_PADDING = 24; // KioskShell `p-6`

/** Fonts loaded and one frame laid out before measuring. */
export async function settle() {
  await document.fonts.ready;
  await new Promise((r) => requestAnimationFrame(() => r(null)));
}

/** The lowest rendered bottom edge in `el`, clipped or not. */
export function lowestDescendantBottom(el: Element): number {
  let max = el.getBoundingClientRect().bottom;
  for (const d of el.querySelectorAll("*")) {
    const r = d.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    max = Math.max(max, r.bottom);
  }
  return max;
}

/**
 * Horizontal extent of what is actually PAINTED in `el`: its text (via
 * `Range`, so a `nowrap` text wider than its box counts), its SVG icons and
 * its pill boxes (`rounded-full`: border + padding). Box-filling wrappers
 * (`flex-1`, grid cells) are ignored — they would always report the cell's
 * width and make the measure vacuous (13.2). Screen-reader-only text is
 * skipped; an ellipsised (`truncate`) text counts up to its own box.
 */
export function contentExtent(el: Element): { left: number; right: number } {
  const { left, right } = paintedBox(el);
  return { left, right };
}

/** `contentExtent` in both directions: the box of what is PAINTED in `el`. */
export function paintedBox(el: Element): {
  left: number;
  right: number;
  top: number;
  bottom: number;
} {
  let left = Infinity;
  let right = -Infinity;
  let top = Infinity;
  let bottom = -Infinity;
  const add = (r: DOMRect) => {
    if (r.width === 0 && r.height === 0) return;
    left = Math.min(left, r.left);
    right = Math.max(right, r.right);
    top = Math.min(top, r.top);
    bottom = Math.max(bottom, r.bottom);
  };
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    if (!n.textContent?.trim() || n.parentElement?.closest(".sr-only"))
      continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    const r = range.getBoundingClientRect();
    // A `truncate` text (ellipsis) paints only within its own box, but its
    // Range reports the full, unclipped width. Clip to that box — and ONLY for
    // an ellipsis: text cut by a plain `overflow-hidden` is a defect to count.
    const parent = n.parentElement!;
    if (getComputedStyle(parent).textOverflow === "ellipsis") {
      const c = parent.getBoundingClientRect();
      add(
        new DOMRect(
          Math.max(r.left, c.left),
          r.top,
          Math.max(0, Math.min(r.right, c.right) - Math.max(r.left, c.left)),
          r.height,
        ),
      );
    } else add(r);
  }
  for (const d of el.querySelectorAll("svg, .rounded-full"))
    add(d.getBoundingClientRect());
  return { left, right, top, bottom };
}

/**
 * Height of a detail page: the CSS really applied (the stage gap token —
 * else every height is meaningless and the test would pass on an empty
 * layout), and nothing rendered below the stage padding.
 *
 * The ASSERTION runs on boxes (any descendant spilling past 724 fails, even
 * clipped). The REPORTED spare is what is painted: a `flex-1` page always ends
 * at 724, so its box would log a vacuous "0px spare" (lesson of 13.2).
 */
export function expectStageFits(state: string): string {
  const stage = document.querySelector('[data-testid="stage"]')!;
  expect(getComputedStyle(stage).rowGap).toBe("14px");
  // The stage's OWN box always ends at 748 (it is h-full): measure what it
  // holds — the top bar, the page, whatever a card spills.
  const bottom = Math.max(
    ...Array.from(stage.children).map(lowestDescendantBottom),
  );
  const max = VIEWPORT_H - STAGE_PADDING;
  const painted = paintedBox(stage).bottom;
  const line = `[${state}] page: boxes end at ${bottom.toFixed(1)} (max ${max}); lowest PAINTED content ${painted.toFixed(1)} (${(max - painted).toFixed(1)}px spare)`;
  expect(bottom, line).toBeLessThanOrEqual(max + 0.5);
  return line;
}

/**
 * Each item lies wholly inside its box (bottom and right, minus the box's
 * padding): a box with `overflow-hidden` would otherwise clip it silently
 * while the page as a whole still "fits". Returns the smallest PAINTED spare.
 */
export function expectInside(
  box: Element,
  items: readonly Element[],
  what: string,
): { bottom: number; right: number } {
  const b = box.getBoundingClientRect();
  const cs = getComputedStyle(box);
  const innerBottom =
    b.bottom - parseFloat(cs.paddingBottom) - parseFloat(cs.borderBottomWidth);
  const innerRight =
    b.right - parseFloat(cs.paddingRight) - parseFloat(cs.borderRightWidth);
  let spareBottom = Infinity;
  let spareRight = Infinity;
  for (const item of items) {
    // Bottom: the item's box (a fixed-height row clipped by its card) AND what
    // it paints. Right: what it paints only — a stretching box always ends at
    // the inner edge and would make the spare vacuous.
    const r = item.getBoundingClientRect();
    const p = paintedBox(item);
    const right = Number.isFinite(p.right) ? p.right : r.left;
    const bottom = Math.max(
      r.bottom,
      Number.isFinite(p.bottom) ? p.bottom : r.bottom,
    );
    expect(
      bottom,
      `${what}: "${item.textContent?.slice(0, 40)}" passes the bottom by ${Math.ceil(bottom - innerBottom)}px`,
    ).toBeLessThanOrEqual(innerBottom + 0.5);
    expect(
      right,
      `${what}: "${item.textContent?.slice(0, 40)}" passes the right edge by ${Math.ceil(right - innerRight)}px`,
    ).toBeLessThanOrEqual(innerRight + 0.5);
    if (Number.isFinite(p.bottom))
      spareBottom = Math.min(spareBottom, innerBottom - p.bottom);
    spareRight = Math.min(spareRight, innerRight - right);
  }
  return { bottom: spareBottom, right: spareRight };
}

/**
 * The page header row (13.6, AC 8): everything painted stays inside the row,
 * the row inside the stage, and no two controls (buttons, tabs) overlap.
 */
export function expectHeaderFits(header: Element, state: string): string {
  const row = header.getBoundingClientRect();
  const stageRight = VIEWPORT_W - STAGE_PADDING;
  const { right } = contentExtent(header);
  const controls = Array.from(header.querySelectorAll("button"));
  const lastControl = Math.max(
    ...controls.map((c) => c.getBoundingClientRect().right),
  );
  const painted = Math.max(right, lastControl);
  expect(
    row.right,
    `[${state}] header row wider than the stage`,
  ).toBeLessThanOrEqual(stageRight + 0.5);
  expect(
    painted,
    `[${state}] header content spills ${Math.ceil(painted - row.right)}px past its row`,
  ).toBeLessThanOrEqual(row.right + 0.5);
  for (let i = 0; i < controls.length; i++)
    for (let j = i + 1; j < controls.length; j++) {
      const a = controls[i].getBoundingClientRect();
      const b = controls[j].getBoundingClientRect();
      const overlap =
        a.left < b.right - 0.5 &&
        b.left < a.right - 0.5 &&
        a.top < b.bottom - 0.5 &&
        b.top < a.bottom - 0.5;
      expect(
        overlap,
        `[${state}] "${controls[i].textContent}" overlaps "${controls[j].textContent}"`,
      ).toBe(false);
    }
  // The right-hand group sits flush right, so the real slack is the width
  // left to the flexible spacer between the title and that group.
  const spacer = header.querySelector(":scope > .flex-1");
  const slack = spacer ? spacer.getBoundingClientRect().width : NaN;
  return `[${state}] header: ${slack.toFixed(1)}px of slack between the title and the right-hand group`;
}
