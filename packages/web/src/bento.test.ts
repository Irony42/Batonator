import { describe, expect, it } from 'vitest';
import { currentStreak, packProgress } from './bento';

const days = (counts: number[], to = '2026-10-15') =>
  counts.map((count, i) => {
    const d = new Date(`${to}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() - (counts.length - 1 - i));
    return { day: d.toISOString().slice(0, 10), count };
  });

describe('currentStreak', () => {
  it('counts the days in a row with a bâton, up to today', () => {
    expect(currentStreak(days([1, 0, 2, 1, 3]))).toBe(3);
  });

  it('still counts when today has no bâton yet', () => {
    expect(currentStreak(days([1, 2, 1, 0]))).toBe(3);
  });

  it('does not break on a quiet weekend', () => {
    // Thursday, Friday, empty weekend, Monday 19 October.
    expect(currentStreak(days([1, 1, 0, 0, 1], '2026-10-19'))).toBe(3);
    // Same, Monday still quiet.
    expect(currentStreak(days([1, 1, 0, 0, 0], '2026-10-19'))).toBe(2);
  });

  it('is zero when yesterday and today were quiet', () => {
    expect(currentStreak(days([4, 0, 0]))).toBe(0);
    expect(currentStreak([])).toBe(0);
  });
});

describe('packProgress', () => {
  it('says where a count stands in its pack of five', () => {
    expect(packProgress(8)).toEqual({ inPack: 3, nextPack: 2, complete: false });
    expect(packProgress(0)).toEqual({ inPack: 0, nextPack: 1, complete: false });
  });

  it('sees a complete pack on every fifth bâton', () => {
    expect(packProgress(5)).toEqual({ inPack: 5, nextPack: 1, complete: true });
    expect(packProgress(10)).toEqual({ inPack: 5, nextPack: 2, complete: true });
  });
});
