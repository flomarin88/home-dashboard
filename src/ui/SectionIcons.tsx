/**
 * Line icons for the home's domain section cards (UX-DR37: inline SVG,
 * `currentColor`, always next to the section's text label — never alone).
 * Decorative (`aria-hidden`): the heading text carries the meaning. Hand-rolled
 * like every other glyph in the app — no icon dependency.
 */
const svgProps = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

/** Thermometer — the « Ambiance » section (same glyph as the weather fallback). */
export function ThermometerIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} {...svgProps}>
      <path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z" />
    </svg>
  );
}

/** House — the « Maison » section. */
export function HouseIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} {...svgProps}>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9v12h14V9" />
      <path d="M10 21v-6h4v6" />
    </svg>
  );
}
