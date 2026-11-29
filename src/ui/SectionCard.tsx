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
  right,
  stale = false,
  children,
  wrap,
  footer,
  className = "",
}: {
  title: string;
  /** Optional inline SVG (`currentColor`) shown before the title. */
  icon?: ReactNode;
  /** Optional content at the heading's right end (e.g. a hint, Story 13.6). */
  right?: ReactNode;
  /** Socket lost (AD-6): dashed stale border instead of the hairline (Story 4.2). */
  stale?: boolean;
  /** Optional — a zone can render as an empty titled card until its feature lands. */
  children?: ReactNode;
  /**
   * Wraps the heading + children (e.g. in ONE navigation button), leaving the
   * `footer` outside it — a card with its own controls cannot nest them in its
   * navigation button (Story 12.2).
   */
  wrap?: (content: ReactNode) => ReactNode;
  /** Rendered after the (wrapped) content, outside `wrap` — e.g. controls. */
  footer?: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-lg border ${stale ? "border-dashed border-stale" : "border-card-border"} bg-card-fill p-4 shadow-card backdrop-blur-glass ${className}`}
    >
      {(wrap ?? ((c: ReactNode) => c))(
        <>
          {right ? (
            <div className="mb-3 flex items-center gap-2">
              <Heading title={title} icon={icon} className="min-w-0 flex-1" />
              {right}
            </div>
          ) : (
            <Heading title={title} icon={icon} className="mb-3" />
          )}
          {children}
        </>,
      )}
      {footer}
    </section>
  );
}

function Heading({
  title,
  icon,
  className,
}: {
  title: string;
  icon?: ReactNode;
  className: string;
}) {
  return (
    <h2
      className={`flex items-center gap-2 text-section-heading font-bold uppercase tracking-[0.08em] text-text-muted ${className}`}
    >
      {icon ? <span className="shrink-0">{icon}</span> : null}
      {title}
    </h2>
  );
}
