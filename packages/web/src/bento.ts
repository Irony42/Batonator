// Small numbers the home page tiles show, computed from what the API already returns.
import { isWorkingDay } from '@batonator/domain';

/**
 * Days in a row with at least one bâton, ending today, or yesterday if today is still quiet.
 * Saturdays and Sundays never break it: nobody works then, so nobody jokes.
 */
export function currentStreak(days: { day: string; count: number }[]): number {
  let i = days.length - 1;
  if (i >= 0 && days[i]!.count === 0) i -= 1;
  let streak = 0;
  for (; i >= 0; i -= 1) {
    const { day, count } = days[i]!;
    if (count > 0) streak += 1;
    else if (isWorkingDay(day)) break;
  }
  return streak;
}

/** Where a count stands in its packs of five; the fifth bâton completes a pack. */
export function packProgress(count: number): {
  inPack: number;
  nextPack: number;
  complete: boolean;
} {
  const complete = count > 0 && count % 5 === 0;
  return complete
    ? { inPack: 5, nextPack: count / 5, complete }
    : { inPack: count % 5, nextPack: Math.floor(count / 5) + 1, complete };
}
