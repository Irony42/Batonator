import type { MemberId } from './events.ts';
import { memberView, type MemberView } from './members.ts';
import { isAuthor, type State } from './state.ts';
import { localTime, weekdayOf } from './time.ts';

export const WEEKDAYS_FR = [
  'lundi',
  'mardi',
  'mercredi',
  'jeudi',
  'vendredi',
  'samedi',
  'dimanche',
] as const;

export interface TimeStats {
  /** Null for the whole team. */
  member: MemberView | null;
  total: number;
  /** Active bâtons per weekday of the joke, Monday first. */
  byWeekday: number[];
  /** Active bâtons per hour (Paris) at which the bâton was planted, 0–23. */
  byHour: number[];
  /** Index of the busiest weekday / hour; ties go to the earliest. Null when empty. */
  busiestWeekday: number | null;
  busiestHour: number | null;
}

/** When do bad jokes happen? For the team, or for the jokes one member told. */
export function timeStats(state: State, memberId: MemberId | null): TimeStats | null {
  if (memberId !== null && !state.members.has(memberId)) return null;
  const byWeekday = new Array<number>(7).fill(0);
  const byHour = new Array<number>(24).fill(0);
  let total = 0;
  for (const baton of state.batons.values()) {
    if (baton.status !== 'active') continue;
    if (memberId !== null && !isAuthor(baton, memberId)) continue;
    total += 1;
    byWeekday[weekdayOf(baton.jokeDate)]! += 1;
    byHour[localTime(baton.givenAt).hour]! += 1;
  }
  return {
    member: memberId === null ? null : memberView(state, memberId),
    total,
    byWeekday,
    byHour,
    busiestWeekday: total ? argMax(byWeekday) : null,
    busiestHour: total ? argMax(byHour) : null,
  };
}

function argMax(values: number[]): number {
  return values.reduce((best, value, index) => (value > values[best]! ? index : best), 0);
}
