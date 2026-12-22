import { describe, expect, it } from 'vitest';
import { buildNetwork, nearest, shortestWay, waysFrom, type Knot } from './network';

const knot = (x: number, y: number, links: number[]): Knot => ({
  home: { x, y },
  r: 5,
  hub: false,
  phase: 0,
  links,
});

describe('the network', () => {
  it.each([
    [320, 568],
    [1440, 900],
    [2560, 1440],
  ])('reaches every knot from every other at %i×%i', (w, h) => {
    const knots = buildNetwork(w, h, 529);
    expect(waysFrom(knots, 0).far.every(Number.isFinite)).toBe(true);
    for (const { home } of knots) {
      expect(home.x).toBeGreaterThan(0);
      expect(home.x).toBeLessThan(w);
      expect(home.y).toBeGreaterThan(0);
      expect(home.y).toBeLessThan(h);
    }
  });

  it('takes the shortest way, not the one with the fewest links', () => {
    // 0 → 3 → 2 goes far below; 0 → 1 → 4 → 2 has one more link and is straight.
    const knots = [
      knot(0, 0, [1, 3]),
      knot(100, 0, [0, 4]),
      knot(300, 0, [3, 4]),
      knot(150, 900, [0, 2]),
      knot(200, 0, [1, 2]),
    ];
    expect(shortestWay(knots, 0, 2)).toEqual([0, 1, 4, 2]);
    expect(shortestWay(knots, 2, 2)).toEqual([2]);
  });

  it('finds the closest knots, closest first', () => {
    const knots = [knot(0, 0, []), knot(50, 0, []), knot(10, 0, [])];
    expect(nearest(knots, { x: 12, y: 0 }, 2)).toEqual([2, 0]);
  });
});
