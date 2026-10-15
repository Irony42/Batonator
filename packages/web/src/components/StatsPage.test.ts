import { describe, expect, it } from 'vitest';
import { focusHours } from './StatsPage';

const hours = (counts: Record<number, number>) =>
  Array.from({ length: 24 }, (_, h) => counts[h] ?? 0);

describe('focusHours', () => {
  it('keeps the working day when the jokes fall inside it', () => {
    expect(focusHours(hours({ 10: 2, 16: 5 }))).toEqual([9, 10, 11, 12, 13, 14, 15, 16, 17, 18]);
  });

  it('widens to the earliest and latest jokes', () => {
    const range = focusHours(hours({ 7: 1, 21: 1 }));
    expect(range[0]).toBe(7);
    expect(range.at(-1)).toBe(21);
  });

  it('shows the working day when there is no joke at all', () => {
    expect(focusHours(hours({}))).toHaveLength(10);
  });
});
