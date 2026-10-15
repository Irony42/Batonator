import { useEffect, useRef } from 'react';
import type { JokeCalendar as Calendar } from '@batonator/domain';
import { formatDay, plural } from '../format';

const MONTH = new Intl.DateTimeFormat('fr-FR', { month: 'short', timeZone: 'UTC' });
const ROW_LABELS = ['lun.', '', 'mer.', '', 'ven.', '', ''];

/** 0 = no bâton, 1–4 = share of the busiest day. */
export function calendarLevel(count: number, max: number): number {
  if (count === 0 || max === 0) return 0;
  return Math.max(1, Math.ceil((count / max) * 4));
}

const MIN_WEEKS = 13;

/** The weeks worth drawing: from the first one with a bâton, and at least three months. */
export function visibleWeeks<T extends { count: number } | null>(weeks: T[][]): T[][] {
  const first = weeks.findIndex((week) => week.some((day) => day !== null && day.count > 0));
  const start = Math.min(first === -1 ? weeks.length : first, weeks.length - MIN_WEEKS);
  return weeks.slice(Math.max(0, start));
}

/** One year of bad jokes, one square per day, like a GitHub contribution graph. */
export function JokeCalendar({ calendar }: { calendar: Calendar }) {
  const scroller = useRef<HTMLDivElement>(null);
  // Most recent weeks first in view on narrow screens.
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [calendar]);

  const weeks = visibleWeeks(calendar.weeks);
  const summary = `${plural(calendar.total, 'bâton', 'bâtons')} sur ${plural(calendar.activeDays, 'jour', 'jours')} en un an, plus longue série : ${plural(calendar.longestStreak, 'jour', 'jours')} de suite`;

  return (
    <div className="cal">
      <div
        className="cal-scroll"
        ref={scroller}
        // Scrolls sideways on narrow screens: keyboard users need to reach it.
        tabIndex={0}
        role="region"
        aria-label="Calendrier des blagues, défilement horizontal"
      >
        <div className="cal-grid" role="img" aria-label={summary}>
          <div className="cal-rows" aria-hidden="true">
            <span />
            {ROW_LABELS.map((label, i) => (
              <span key={i}>{label}</span>
            ))}
          </div>
          {weeks.map((week, w) => {
            const first = week.find((d) => d !== null);
            const monthStarts = first && week.some((d) => d?.day.endsWith('-01'));
            // The first column names its month, unless the next one starts a month (labels would touch).
            const nextStarts = weeks[w + 1]?.some((d) => d?.day.endsWith('-01'));
            const label =
              first && ((w === 0 && !nextStarts) || monthStarts)
                ? MONTH.format(
                    new Date(
                      `${(week.find((d) => d?.day.endsWith('-01')) ?? first).day}T00:00:00Z`,
                    ),
                  )
                : '';
            return (
              <div key={w} className="cal-week" aria-hidden="true">
                <span className="cal-month">{label}</span>
                {week.map((day, d) =>
                  day ? (
                    <span
                      key={d}
                      className={`cal-cell level-${calendarLevel(day.count, calendar.max)}`}
                      title={`${day.count ? plural(day.count, 'bâton', 'bâtons') : 'Aucun bâton'} le ${formatDay(day.day)}`}
                    />
                  ) : (
                    <span key={d} className="cal-empty" />
                  ),
                )}
              </div>
            );
          })}
        </div>
      </div>
      <p className="cal-legend muted small" aria-hidden="true">
        Moins
        {[0, 1, 2, 3, 4].map((level) => (
          <span key={level} className={`cal-cell level-${level}`} />
        ))}
        Plus
      </p>
      <p className="muted small">{summary}.</p>
    </div>
  );
}
