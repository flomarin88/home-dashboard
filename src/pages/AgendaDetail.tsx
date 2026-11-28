import { useState } from "react";
import { calendarsConfig } from "../entities";
import { useCalendarEvents } from "../hakit/useCalendarEvents";
import { formatSince } from "../hakit/stale";
import {
  dayRange,
  weekRange,
  monthRange,
  shiftAnchor,
  rangeLabel,
  formatEventTime,
  type AgendaEvent,
  type RangeUnit,
} from "../agenda/select";
import { groupByDay, capEvents, type DayBucket } from "../agenda/group";
import { PageHeader } from "../ui/PageHeader";
import { CalendarIcon } from "../widgets/AgendaIcons";

/** The three ranges the page can ask for. Local to the page, never persisted. */
type AgendaView = "jour" | "semaine" | "mois";

const VIEWS: readonly { id: AgendaView; label: string; unit: RangeUnit }[] = [
  { id: "jour", label: "Jour", unit: "day" },
  { id: "semaine", label: "Semaine", unit: "week" },
  { id: "mois", label: "Mois", unit: "month" },
];

const UNIT: Record<AgendaView, RangeUnit> = {
  jour: "day",
  semaine: "week",
  mois: "month",
};

/** How many event chips a month cell shows before collapsing into "+N". */
const MONTH_CHIP_CAP = 2;

/**
 * How many event cards a week row shows before "+N" (Story 13.6). Three cards
 * fit a row with their calendar name, time and a readable title (measured in
 * AgendaDetail.layout.test); a fourth would be squeezed or clipped out of
 * sight — and an appointment silently missing from the week is worse than a
 * counted "+1".
 */
const WEEK_CHIP_CAP = 3;

const DAY_FMT = new Intl.DateTimeFormat("fr-FR", { weekday: "long" });
const DATE_FMT = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
});
const WEEKDAY_SHORT = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

function isSameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/**
 * AgendaDetail — the deep page behind the top-bar agenda chip (Story 10.2,
 * AD-10/UX-DR29). Content only: the ground and the top bar belong to
 * `KioskShell` (TD-1).
 *
 * It rides the SAME query read path as Story 10.1 (`useCalendarEvents`,
 * AD-17) — only the requested range changes. That is the point of the story:
 * if the seam needed rewriting to serve three ranges, it was not a seam.
 *
 * The day view carries the WHOLE day, past included, which is exactly what the
 * micro-tile cannot show: the tile answers "what's next", the page answers "how
 * does my week fill up".
 *
 * No colour per calendar (Florian, 2026-07-29): the calendar NAME carries the
 * identity wherever it fits (UX-DR26 requires it anyway), and the month cells,
 * where it does not fit, simply do not show it. Today is marked by a WORD plus a
 * plain bright border — never by a domain accent (UX-DR14).
 *
 * v3 grammar since Story 13.6: the shared `PageHeader` carries the view
 * controls (they fit its row — measured in AgendaDetail.layout.test, AC 6),
 * and every event of the day and week views is an `EventCard` naming its
 * calendar above its time and title; an all-day event reads "Journée" on a
 * lighter fill, never the fill alone. The month view keeps no name (D2).
 *
 * Navigable since Florian asked for it (2026-07-29): `‹` `›` step by one day,
 * one week or one month depending on the view, and the period on screen is
 * spelled out between them. The story had excluded this on purpose — once you
 * can leave the current week, "which week is this?" stops being obvious, which
 * is exactly why the reminder ships with the arrows rather than after them.
 *
 * Read only end to end: no write, no optimism, no undo, nothing persisted
 * (AD-1/AD-3) — including the selected view AND the anchor, both of which reset
 * to today on every visit. That reset is what keeps a wall-mounted kiosk from
 * being stranded three months into the future because someone tapped twice.
 */
export function AgendaDetail() {
  const [view, setView] = useState<AgendaView>("jour");
  // The date the displayed range is built from. Starts at today and moves with
  // the arrows; kept across a view switch, so leaving the week of 3 August for
  // the month view lands on August, not back on the current month.
  const [anchor, setAnchor] = useState(() => new Date());
  // The REAL today, for the "auj." marker. Deliberately not the anchor: every
  // navigated page would otherwise sprout its own "today".
  const now = new Date();
  const unit = UNIT[view];
  const range =
    view === "jour"
      ? dayRange(anchor)
      : view === "semaine"
        ? weekRange(anchor)
        : monthRange(anchor);

  const { events, isStale, loading, since, unreadable } =
    useCalendarEvents(range);
  const buckets = groupByDay(events, range);

  return (
    <div className="flex h-full flex-col gap-3 overflow-hidden">
      {/* ONE 52px row: back, title, then the toggle, the arrows, the period
          and « Aujourd'hui » — and, from Story 10.3, the calendar filters on
          the same row (UX-DR29). Two rows would cost the views their room. */}
      <PageHeader
        title="Agenda"
        icon={<CalendarIcon size={20} />}
        right={
          <div className="flex flex-none items-center gap-3">
            <div
              role="tablist"
              aria-label="Plage affichée"
              className="flex gap-1 rounded-md border border-tile-border bg-black/20 p-1"
            >
              {VIEWS.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  role="tab"
                  aria-selected={view === v.id}
                  onClick={() => setView(v.id)}
                  className={`flex h-[44px] min-w-[84px] items-center justify-center rounded-[10px] px-3 text-label font-semibold ${
                    view === v.id
                      ? "border border-card-border bg-white/10 text-text"
                      : "text-text-muted"
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1">
              <NavButton
                label="Période précédente"
                onClick={() => setAnchor((a) => shiftAnchor(a, unit, -1))}
              >
                ‹
              </NavButton>
              <span className="min-w-[170px] text-center text-label font-semibold capitalize text-text">
                {rangeLabel(anchor, unit)}
              </span>
              <NavButton
                label="Période suivante"
                onClick={() => setAnchor((a) => shiftAnchor(a, unit, 1))}
              >
                ›
              </NavButton>
              {/* Retour au présent. Sans lui, revenir depuis mars demande de
                  recompter ses clics ou de quitter la page — et sur un écran
                  mural la seconde option n'est pas évidente.

                  Jamais `disabled` quand on y est déjà : un contrôle désactivé
                  est une cible morte que les lecteurs d'écran sautent
                  (précédent consigné en revue de 6.1). Le clic est simplement
                  idempotent — même ancrage, même plage, aucune requête. */}
              <button
                type="button"
                onClick={() => setAnchor(new Date())}
                className="ml-1 flex h-[44px] items-center rounded-md border border-tile-border bg-tile-fill px-3 text-label font-semibold text-text-muted"
              >
                Aujourd'hui
              </button>
            </div>
          </div>
        }
      />

      {/* The offline stamp gets its own line under the header, only while
          stale: inside the header row it would push the controls past the
          stage edge — it needs ~122px, the row has ~117px of slack (WebKit,
          AgendaDetail.layout.test, 2026-11-28). */}
      {isStale ? (
        <div className="flex flex-none justify-end">
          <span className="inline-flex items-center gap-1 rounded-full bg-stale/25 px-2 py-0.5 text-caption text-stale-text">
            Hors ligne{since ? ` · ${formatSince(since)}` : ""}
          </span>
        </div>
      ) : null}

      <div
        className={`flex min-h-0 flex-1 flex-col overflow-hidden ${
          isStale || unreadable ? "opacity-60" : ""
        }`}
      >
        <AgendaBody
          view={view}
          buckets={buckets}
          now={now}
          loading={loading}
          unreadable={unreadable}
        />
      </div>
    </div>
  );
}

/**
 * The states that must never look like an empty calendar, in the order that
 * matters: "nothing came back yet" and "the reply was unreadable" both outrank
 * "your day is free" (AD-17, and the guard the 10.1 review added).
 */
function AgendaBody({
  view,
  buckets,
  now,
  loading,
  unreadable,
}: {
  view: AgendaView;
  buckets: DayBucket[];
  now: Date;
  loading: boolean;
  unreadable: boolean;
}) {
  if (loading) return <Notice>Chargement…</Notice>;
  if (unreadable)
    return (
      <Notice>Agenda indisponible — réponse de Home Assistant illisible</Notice>
    );
  if (view === "jour")
    return (
      <DayView
        bucket={buckets[0]}
        isToday={buckets[0] ? isSameLocalDay(buckets[0].date, now) : false}
      />
    );
  if (view === "semaine") return <WeekView buckets={buckets} now={now} />;
  return <MonthView buckets={buckets} now={now} />;
}

/** One arrow. Named for screen readers, sized for fingers (NFR2). */
function NavButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="flex h-[44px] w-[44px] items-center justify-center rounded-md border border-tile-border bg-tile-fill text-label font-semibold text-text-muted"
    >
      {children}
    </button>
  );
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 items-center justify-center text-meta text-text-muted">
      {children}
    </div>
  );
}

/** The calendar an event came from, by NAME — never a colour dot (UX-DR26). */
function calendarName(id: string): string {
  return calendarsConfig().find((c) => c.entityId === id)?.label ?? "—";
}

/** "17:30" for a timed event, the whole-day marker otherwise. */
function whenLabel(e: AgendaEvent): string {
  return e.allDay ? "Journée" : formatEventTime(e.start);
}

/**
 * One event as the v3 mock draws it (`.ev`, Story 13.6): the calendar's NAME
 * in small capitals above, then the time — or "Journée" — and the title. An
 * all-day event sits on a lighter fill AND says "Journée": the fill is never
 * the only cue (UX-DR14). No colour per calendar (UX-DR26).
 * `size="day"` is the roomy day-view card, `size="chip"` the week-row card.
 */
function EventCard({
  event: e,
  size,
}: {
  event: AgendaEvent;
  size: "day" | "chip";
}) {
  const fill = e.allDay ? "bg-white/[0.11]" : "bg-white/[0.07]";
  const box =
    size === "day"
      ? "w-full px-4 py-1.5"
      : "min-w-0 max-w-[240px] flex-[0_1_auto] px-2.5 py-1";
  const line = size === "day" ? "text-label" : "text-meta";
  return (
    <div
      data-testid="event-card"
      className={`flex flex-col overflow-hidden rounded-sm border border-tile-border ${fill} ${box}`}
    >
      <span className="truncate text-caption uppercase tracking-wider text-text-muted">
        {calendarName(e.calendarId)}
      </span>
      <span className={`flex min-w-0 items-baseline gap-2 ${line}`}>
        <span className="flex-none font-bold tabular-nums text-text">
          {whenLabel(e)}
        </span>
        <span className="min-w-0 truncate text-text">{e.summary}</span>
      </span>
    </div>
  );
}

/**
 * Day view — the whole day, PAST INCLUDED. That is its reason to exist next to
 * the micro-tile, which only ever shows what is still ahead.
 */
function DayView({
  bucket,
  isToday,
}: {
  bucket: DayBucket | undefined;
  isToday: boolean;
}) {
  // The empty state has to know WHICH day it is talking about. It was written
  // when this view could only ever show today; navigation turned "Rien
  // aujourd'hui" into a falsehood the moment you stepped to tomorrow.
  if (!bucket || bucket.events.length === 0)
    return <Notice>{isToday ? "Rien aujourd'hui" : "Rien ce jour-là"}</Notice>;

  return (
    <ul className="flex min-h-0 flex-1 flex-col gap-2 overflow-hidden">
      {bucket.events.map((e, i) => (
        <li key={`${e.calendarId}-${e.start.getTime()}-${i}`}>
          <EventCard event={e} size="day" />
        </li>
      ))}
    </ul>
  );
}

/**
 * Week view — SEVEN ROWS, not seven columns (UX-DR29). At 134px wide a day
 * column truncates everything; as a row, each day gets its name, its date and
 * its events in the clear. The v3 mock draws columns; Florian kept the rows
 * (D1, 2026-11-28) and the events took the mock's card, calendar name
 * included. Up to `WEEK_CHIP_CAP` cards on one line, then "+N" — never a card
 * wrapped out of sight.
 */
function WeekView({ buckets, now }: { buckets: DayBucket[]; now: Date }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5">
      {buckets.map((b) => {
        const today = isSameLocalDay(b.date, now);
        return (
          <div
            key={b.date.getTime()}
            className={`flex min-h-0 flex-1 items-stretch gap-3 overflow-hidden rounded-md border bg-tile-fill px-3 py-2 ${
              today ? "border-text/45 bg-white/[0.07]" : "border-tile-border"
            }`}
          >
            <div className="flex w-[132px] flex-none flex-col justify-center">
              <span className="text-label font-semibold capitalize text-text">
                {DAY_FMT.format(b.date)}
                {/* A WORD, not just the border: colour and weight alone would
                    fail UX-DR14. */}
                {today ? (
                  <span className="ml-1 text-caption font-bold uppercase tracking-wider text-text">
                    · aujourd'hui
                  </span>
                ) : null}
              </span>
              <span className="text-caption tabular-nums text-text-muted">
                {DATE_FMT.format(b.date)}
              </span>
            </div>
            <div
              data-testid="week-events"
              className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden"
            >
              {b.events.length === 0 ? (
                <span className="text-caption text-text-muted">rien</span>
              ) : (
                <WeekEvents events={b.events} />
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** A week row's cards: the first `WEEK_CHIP_CAP`, then the rest as "+N". */
function WeekEvents({ events }: { events: AgendaEvent[] }) {
  const { shown, overflow } = capEvents(events, WEEK_CHIP_CAP);
  return (
    <>
      {shown.map((e, i) => (
        <EventCard
          key={`${e.calendarId}-${e.start.getTime()}-${i}`}
          event={e}
          size="chip"
        />
      ))}
      {overflow > 0 ? (
        <span className="flex-none text-caption font-semibold text-text-muted">
          +{overflow}
        </span>
      ) : null}
    </>
  );
}

/**
 * Month view — a 7×6 grid of ~134×78px cells (UX-DR29, measured in a browser).
 * A density map, not an index: day number, up to two chips, then "+N".
 *
 * The grid always draws 42 cells, but the query asks for the STRICT month
 * (Florian, 2026-07-29). Cells outside it therefore hold no data at all — so
 * they render their day number alone, heavily dimmed, and deliberately show no
 * "rien" state. Saying nothing is honest; claiming a day is free when it was
 * never asked about is not.
 */
function MonthView({ buckets, now }: { buckets: DayBucket[]; now: Date }) {
  if (buckets.length === 0) return <Notice>Rien ce mois-ci</Notice>;

  const first = buckets[0].date;
  // Monday-first offset: getDay() is 0 on Sunday, the same trap `weekRange`
  // guards against.
  const dow = first.getDay();
  const lead = dow === 0 ? 6 : dow - 1;
  const cells: (DayBucket | null)[] = [
    ...Array.from({ length: lead }, () => null),
    ...buckets,
  ];
  while (cells.length < 42) cells.push(null);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5">
      <div className="grid flex-none grid-cols-7 gap-1.5">
        {WEEKDAY_SHORT.map((d) => (
          <div
            key={d}
            className="pb-0.5 text-center text-caption font-bold uppercase tracking-wider text-text-muted"
          >
            {d}
          </div>
        ))}
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-7 grid-rows-6 gap-1.5">
        {cells.map((b, i) =>
          b === null ? (
            // Outside the requested month: no data was ever fetched for this
            // day, so it asserts nothing about its contents.
            <div
              key={`out-${i}`}
              className="rounded-[10px] border border-tile-border bg-tile-fill opacity-30"
            />
          ) : (
            <MonthCell key={b.date.getTime()} bucket={b} now={now} />
          ),
        )}
      </div>
    </div>
  );
}

function MonthCell({ bucket, now }: { bucket: DayBucket; now: Date }) {
  const today = isSameLocalDay(bucket.date, now);
  const { shown, overflow } = capEvents(bucket.events, MONTH_CHIP_CAP);

  return (
    <div
      className={`flex flex-col gap-[3px] overflow-hidden rounded-[10px] border bg-tile-fill px-1.5 py-1 ${
        today ? "border-text/50 bg-white/[0.08]" : "border-tile-border"
      }`}
    >
      <span className="flex items-center gap-1 text-caption font-bold tabular-nums text-text">
        {bucket.date.getDate()}
        {today ? (
          <span className="text-[8.5px] font-bold uppercase tracking-wider text-text-muted">
            auj.
          </span>
        ) : null}
      </span>
      {shown.map((e, i) => (
        <span
          key={`${e.calendarId}-${e.start.getTime()}-${i}`}
          className="flex h-[17px] items-center gap-1 overflow-hidden whitespace-nowrap rounded-[5px] border border-card-border bg-card-fill px-1 text-[10px]"
        >
          <span className="font-bold tabular-nums text-text">
            {whenLabel(e)}
          </span>
          <span className="truncate text-text-muted">{e.summary}</span>
        </span>
      ))}
      {overflow > 0 ? (
        <span className="mt-auto text-[9.5px] text-text-muted">
          +{overflow}
        </span>
      ) : null}
    </div>
  );
}
