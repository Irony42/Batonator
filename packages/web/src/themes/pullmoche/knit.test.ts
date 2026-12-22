import { describe, expect, it } from 'vitest';
import { jumper } from './knit';

describe('the knitted jumper', () => {
  it.each([
    ['a wide screen', 1440, 900],
    ['a laptop', 1366, 650],
    ['a phone', 390, 844],
    ['a phone on its side', 844, 390],
    ['a small window', 600, 400],
    ['a very wide screen', 3440, 1440],
  ])('covers %s, its motifs inside', (_, w, h) => {
    const { columns, rows, cell, tall, nose, under, bulbs } = jumper(w, h);
    const reindeer = nose.y - 13.5 * tall;
    expect(columns * cell).toBeGreaterThanOrEqual(w - 1);
    expect(rows * tall).toBeGreaterThanOrEqual(h);
    expect(nose.x).toBeCloseTo(w / 2, -1);
    expect(reindeer).toBeGreaterThanOrEqual(-0.01);
    expect(nose.y).toBeLessThan(under);
    // Room for the label below the name.
    expect(under).toBeLessThan(h * 0.9);
    expect(bulbs.length).toBeGreaterThan(5);
    for (const { x, y } of bulbs) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(w + cell);
      expect(y).toBeLessThan(h);
    }
  });
});
