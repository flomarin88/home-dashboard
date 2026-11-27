import type { ReactNode } from "react";

/**
 * SectionCard — frosted translucent section container (Story 1.2, UX-DR2).
 *
 * A card-fill surface with a hairline border, large radius, backdrop blur and a
 * soft shadow — translucency + blur IS the glass, never an opaque fill. Carries
 * an UPPERCASE, letter-spaced section heading, optionally preceded by a line
 * icon (UX-DR37: icon + label, never an icon alone). Pure Tailwind; no
 * @hakit/Emotion.
 */
export function SectionCard({
  title,
  icon,
  children,
  className = "",
}: {
  title: string;
  /** Optional inline SVG (`currentColor`) shown before the title. */
  icon?: ReactNode;
  /** Optional — a zone can render as an empty titled card until its feature lands. */
  children?: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-lg border border-card-border bg-card-fill p-4 shadow-card backdrop-blur-glass ${className}`}
    >
      <h2 className="mb-3 flex items-center gap-2 text-section-heading font-bold uppercase tracking-[0.08em] text-text-muted">
        {icon ? <span className="shrink-0">{icon}</span> : null}
        {title}
      </h2>
      {children}
    </section>
  );
}
