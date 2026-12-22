import { seeded } from '../season/seeded';

export interface Knot {
  /** Where it lives; it drifts around that point. */
  home: { x: number; y: number };
  r: number;
  /** A bigger one with a full heart, like the « o » of the logo. */
  hub: boolean;
  phase: number;
  links: number[];
}

/** A hub now and then, and the size of the squares the knots are scattered over. */
const HUB_EVERY = 7;
export const SPACING = 168;

const between = (a: Knot, b: Knot) => Math.hypot(a.home.x - b.home.x, a.home.y - b.home.y);

function link(knots: Knot[], a: number, b: number) {
  if (a === b || knots[a]!.links.includes(b)) return;
  knots[a]!.links.push(b);
  knots[b]!.links.push(a);
}

/** A network over the whole window: every knot can be reached from every other. */
export function buildNetwork(w: number, h: number, seed: number): Knot[] {
  const r = seeded(seed);
  const across = Math.max(2, Math.round(w / SPACING));
  const down = Math.max(2, Math.round(h / SPACING));
  const knots: Knot[] = [];
  for (let row = 0; row < down; row += 1) {
    for (let column = 0; column < across; column += 1) {
      const hub = knots.length % HUB_EVERY === 3;
      knots.push({
        home: {
          x: ((column + 0.12 + r() * 0.76) / across) * w,
          y: ((row + 0.12 + r() * 0.76) / down) * h,
        },
        r: hub ? 13 + r() * 5 : 4 + r() * 5,
        hub,
        phase: r() * Math.PI * 2,
        links: [],
      });
    }
  }
  knots.forEach((knot, i) => {
    // To the closest of those already in: no knot is left out.
    if (i > 0) link(knots, i, nearest(knots.slice(0, i), knot.home, 1)[0]!);
    for (const other of nearest(knots, knot.home, 3)) link(knots, i, other);
  });
  return knots;
}

/** The closest knots to a point, closest first. */
export function nearest(knots: Knot[], at: { x: number; y: number }, count: number): number[] {
  return knots
    .map((knot, i) => ({ i, d: Math.hypot(knot.home.x - at.x, knot.home.y - at.y) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, count)
    .map(({ i }) => i);
}

/** How far each knot is from one of them, along the links, and the knot to come from (Dijkstra). */
export function waysFrom(knots: Knot[], from: number): { far: number[]; via: number[] } {
  const far = knots.map(() => Infinity);
  const via = knots.map(() => -1);
  const left = new Set(knots.keys());
  far[from] = 0;
  while (left.size > 0) {
    let next = -1;
    for (const i of left) if (next < 0 || far[i]! < far[next]!) next = i;
    left.delete(next);
    for (const i of knots[next]!.links) {
      const d = far[next]! + between(knots[next]!, knots[i]!);
      if (d < far[i]!) {
        far[i] = d;
        via[i] = next;
      }
    }
  }
  return { far, via };
}

/** The shortest way between two knots, both included. */
export function shortestWay(knots: Knot[], from: number, to: number): number[] {
  const { via } = waysFrom(knots, from);
  const way = [to];
  while (way[0] !== from && via[way[0]!]! >= 0) way.unshift(via[way[0]!]!);
  return way;
}
