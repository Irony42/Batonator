import type { MemberId } from './events.ts';
import { memberView, type MemberView } from './members.ts';
import { addDays } from './rules.ts';
import { isAuthor, type State } from './state.ts';
import { weekdayOf } from './time.ts';

export interface CalendarDay {
  day: string;
  count: number;
}

/** GitHub-style calendar: one column per week (Monday first), future days are null. */
export interface JokeCalendar {
  member: MemberView | null;
  from: string;
  to: string;
  weeks: (CalendarDay | null)[][];
  /** Most bâtons on a single day, to scale the colours. */
  max: number;
  total: number;
  activeDays: number;
  longestStreak: number;
}

/** Active bâtons per joke day over the last `weeks` weeks, ending on `today`. */
export function jokeCalendar(
  state: State,
  memberId: MemberId | null,
  today: string,
  weeks: number,
): JokeCalendar | null {
  if (memberId !== null && !state.members.has(memberId)) return null;
  const from = addDays(today, -weekdayOf(today) - 7 * (weeks - 1));

  const counts = new Map<string, number>();
  for (const baton of state.batons.values()) {
    if (baton.status !== 'active') continue;
    if (memberId !== null && !isAuthor(baton, memberId)) continue;
    if (baton.jokeDate < from || baton.jokeDate > today) continue;
    counts.set(baton.jokeDate, (counts.get(baton.jokeDate) ?? 0) + 1);
  }

  const grid: (CalendarDay | null)[][] = [];
  for (let w = 0; w < weeks; w += 1) {
    const week: (CalendarDay | null)[] = [];
    for (let d = 0; d < 7; d += 1) {
      const day = addDays(from, w * 7 + d);
      week.push(day > today ? null : { day, count: counts.get(day) ?? 0 });
    }
    grid.push(week);
  }

  const values = [...counts.values()];
  return {
    member: memberId === null ? null : memberView(state, memberId),
    from,
    to: today,
    weeks: grid,
    max: Math.max(0, ...values),
    total: values.reduce((sum, n) => sum + n, 0),
    activeDays: counts.size,
    longestStreak: longestStreak([...counts.keys()]),
  };
}

/** Monday to Friday. Nobody works on Saturdays and Sundays, so nobody jokes either. */
export function isWorkingDay(day: string): boolean {
  return weekdayOf(day) < 5;
}

/**
 * Longest run of days with a bâton, in working days: a Saturday or a Sunday without one never
 * breaks it, and a weekend day with one still counts (duplicates allowed in `days`).
 */
export function longestStreak(days: string[]): number {
  const sorted = [...new Set(days)].sort();
  let best = 0;
  let run = 0;
  sorted.forEach((day, i) => {
    run = i > 0 && day <= nextWorkingDay(sorted[i - 1]!) ? run + 1 : 1;
    best = Math.max(best, run);
  });
  return best;
}

/** The first working day after `day`. */
function nextWorkingDay(day: string): string {
  let next = addDays(day, 1);
  while (!isWorkingDay(next)) next = addDays(next, 1);
  return next;
}
