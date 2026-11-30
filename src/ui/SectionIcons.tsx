import type { ReactNode } from "react";
import type { SceneIcon as SceneIconName } from "../entities";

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

/** Bulb — the lights summary tile and `/lumieres` (Story 13.4). */
export function BulbIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} {...svgProps}>
      <path d="M9 18h6M10 21h4M12 2a7 7 0 0 0-4 12c.6.6 1 1.3 1 2h6c0-.7.4-1.4 1-2a7 7 0 0 0-4-12z" />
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

/** Video camera — the « Extérieur » card and the `/cameras` page (Story 4.2). */
export function CameraIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} {...svgProps}>
      <rect x="2" y="7" width="14" height="10" rx="2" />
      <path d="m16 11 6-3v8l-6-3" />
    </svg>
  );
}

/** Car — the « Tesla » card and the `/tesla` page (Story 12.1). */
export function CarIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} {...svgProps}>
      <path d="M5 17H3v-5l2-5h14l2 5v5h-2" />
      <path d="M3 12h18" />
      <circle cx="7.5" cy="17" r="2" />
      <circle cx="16.5" cy="17" r="2" />
      <path d="M9.5 17h5" />
    </svg>
  );
}

/** Plug — shown beside the charging state when the car is plugged in. */
export function PlugIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} {...svgProps}>
      <path d="M9 2v6" />
      <path d="M15 2v6" />
      <path d="M6 8h12v3a6 6 0 0 1-12 0z" />
      <path d="M12 17v5" />
    </svg>
  );
}

/** Sparkle — the « Scènes » card and page (Story 13.3). */
export function SceneIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} {...svgProps}>
      <path d="M12 3v4M12 17v4M3 12h4M17 12h4" />
      <path d="m6 6 2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" />
    </svg>
  );
}

/** Loop — the « Automatisations » card and `/automatisations` (Story 13.3). */
export function AutomationIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} {...svgProps}>
      <path d="M17 2l4 4-4 4" />
      <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
      <path d="M7 22l-4-4 4-4" />
      <path d="M21 13v1a4 4 0 0 1-4 4H3" />
    </svg>
  );
}

/**
 * The glyph of one configured scene or automation (`SceneRef.icon`, 13.3).
 * Line icons in `currentColor`, never an emoji (decision 7 of the UX delta).
 */
export function SceneGlyph({
  icon,
  size = 22,
}: {
  icon: SceneIconName;
  size?: number;
}) {
  switch (icon) {
    case "home":
      return <HouseIcon size={size} />;
    case "camera":
      return <CameraIcon size={size} />;
    case "star":
      return <SceneIcon size={size} />;
  }
  return (
    <svg width={size} height={size} {...svgProps}>
      {GLYPH_PATHS[icon]}
    </svg>
  );
}

const GLYPH_PATHS: Record<
  Exclude<SceneIconName, "home" | "camera" | "star">,
  ReactNode
> = {
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  ),
  moon: <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />,
  plate: (
    <>
      <circle cx="12" cy="13" r="6" />
      <path d="M3 3v6a2 2 0 0 0 2 2M5 3v18M21 3v18M21 3c-2 0-3 2-3 5s1 4 3 4" />
    </>
  ),
  film: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M7 3v18M17 3v18M3 8h4M3 16h4M17 8h4M17 16h4" />
    </>
  ),
  door: (
    <>
      <path d="M5 21V3h11v18" />
      <path d="M3 21h18" />
      <path d="M13 12h.01" />
    </>
  ),
  snow: (
    <path d="M12 2v20M4.9 7l14.2 10M4.9 17 19.1 7M9 4l3 2 3-2M9 20l3-2 3 2" />
  ),
  plane: (
    <path d="M17.8 19.2 16 11l3.5-3.5a2.1 2.1 0 0 0-3-3L13 8 4.8 6.2 3 8l6.5 4L7 14.5H4L3 16l4 1 1 4 1.5-1v-3l2.5-2.5 4 6.5z" />
  ),
};
