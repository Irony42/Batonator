// Small numbers the home page tiles show, computed from what the API already returns.

/** Days in a row with at least one bâton, ending today, or yesterday if today is still quiet. */
export function currentStreak(days: { day: string; count: number }[]): number {
  const counts = days.map((d) => d.count);
  let end = counts.length - 1;
  if (end >= 0 && counts[end] === 0) end -= 1;
  let streak = 0;
  for (let i = end; i >= 0 && counts[i]! > 0; i -= 1) streak += 1;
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
