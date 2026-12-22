import { seeded } from '../seeded';
import type { Look } from './looks';

// What grows or settles along the top of a tile, as SVG: a cap of snow and its icicles, daisies,
// poppies and wheat, moss and mushrooms. Drawn for the tile's width; y = 0 is the tile's top edge.

/** Room above and below the edge, in px. */
export const ABOVE = 26;
export const BELOW = 20;

type Random = () => number;

const n = (value: number) => value.toFixed(1);

/** One plant, growing from its foot in its turn (themes/saison/theme.css, .edge-grow). */
function grow(x: number, order: number, drawing: string): string {
  return `<g transform="translate(${n(x)} 1)"><g class="edge-grow" style="--order:${order.toFixed(2)}s">${drawing}</g></g>`;
}

function blade(r: Random, height: number, colour: string): string {
  const x = (r() - 0.5) * 9;
  const lean = (r() - 0.5) * 8;
  return `<path d="M${n(x)} 0q${n(lean * 0.2)} ${n(-height * 0.6)} ${n(lean)} ${n(-height)}" stroke="${colour}"/>`;
}

function tuft(r: Random, colours: string[], height: number): string {
  const blades = Array.from({ length: 4 }, (_, i) =>
    blade(r, height * (0.55 + r() * 0.6), colours[i % colours.length]!),
  );
  return `<g fill="none" stroke-width="1.5" stroke-linecap="round">${blades.join('')}</g>`;
}

function daisy(r: Random, petal: string, heart: string): string {
  const h = 11 + r() * 8;
  const petals = Array.from(
    { length: 9 },
    (_, i) => `<ellipse cy="-2.7" rx="1.05" ry="2.1" transform="rotate(${i * 40})"/>`,
  );
  return `<path d="M0 0q1.5 ${n(-h / 2)} 0 ${n(-h)}" stroke="#5a9a40" stroke-width="1.3" fill="none"/><g transform="translate(0 ${n(-h)})" fill="${petal}">${petals.join('')}<circle r="1.6" fill="${heart}"/></g>`;
}

function poppy(r: Random, petal: string): string {
  const h = 12 + r() * 9;
  return `<path d="M0 0q-1.5 ${n(-h / 2)} 0 ${n(-h)}" stroke="#4f8a38" stroke-width="1.3" fill="none"/><g transform="translate(0 ${n(-h)})"><path d="M-5 -1.5q0 -4.5 5 -3.4q5 -1.1 5 3.4q-1.4 4 -5 3.6q-3.6 .4 -5 -3.6z" fill="${petal}"/><circle r="1.3" cy="-.6" fill="#2a1210"/></g>`;
}

function wheat(r: Random, colour: string): string {
  const h = 14 + r() * 9;
  const grains = Array.from(
    { length: 5 },
    (_, i) =>
      `<ellipse cx="${i % 2 ? 1.4 : -1.4}" cy="${n(-h + i * 2)}" rx="1.1" ry="2" transform="rotate(${i % 2 ? 24 : -24} 0 ${n(-h + i * 2)})"/>`,
  );
  return `<path d="M0 0q2 ${n(-h / 2)} 0 ${n(-h)}" stroke="${colour}" stroke-width="1.1" fill="none"/><g fill="${colour}">${grains.join('')}</g>`;
}

function mushroom(r: Random, cap: string, foot: string): string {
  const s = 4.5 + r() * 3.5;
  return `<path d="M${n(-s * 0.32)} 0q${n(s * 0.12)} ${n(-s * 0.7)} 0 ${n(-s * 1.1)}h${n(s * 0.64)}q${n(-s * 0.12)} ${n(s * 0.4)} 0 ${n(s * 1.1)}z" fill="${foot}"/><path d="M${n(-s)} ${n(-s * 0.95)}q${n(s * 0.1)} ${n(-s * 1.15)} ${n(s)} ${n(-s * 1.15)}t${n(s)} ${n(s * 1.15)}q${n(-s)} ${n(s * 0.4)} ${n(-s * 2)} 0z" fill="${cap}"/><g fill="#fff3e0"><circle cx="${n(-s * 0.4)}" cy="${n(-s * 1.4)}" r="${n(s * 0.16)}"/><circle cx="${n(s * 0.15)}" cy="${n(-s * 1.75)}" r="${n(s * 0.18)}"/><circle cx="${n(s * 0.55)}" cy="${n(-s * 1.3)}" r="${n(s * 0.13)}"/></g>`;
}

function acorn(r: Random, night: boolean): string {
  return `<g transform="rotate(${n(60 + r() * 60)}) translate(0 -3)"><path d="M-2.8 0q0 5.4 2.8 6.6q2.8 -1.2 2.8 -6.6z" fill="${night ? '#a8682c' : '#c98a3c'}"/><path d="M-3.5 .4q0 -3.2 3.5 -3.2t3.5 3.2z" fill="${night ? '#5a3418' : '#7a4a24'}"/><path d="M0 -2.6v-2" stroke="#5a3418" stroke-width="1"/></g>`;
}

/** A row of plants along the edge, each kind picked by `plant`. */
function meadow(width: number, r: Random, plant: (r: Random) => string, step: number): string {
  const parts: string[] = [];
  let order = 0;
  for (let x = 24 + r() * step; x < width - 24; x += step * (0.35 + r() * 1.5)) {
    parts.push(grow(x, 0.2 + (order % 9) * 0.13 + r() * 0.3, plant(r)));
    order += 1;
  }
  return parts.join('');
}

function snowCap(width: number, r: Random, night: boolean): string {
  const left = 5;
  const right = width - 5;
  // The top: soft mounds, thinner towards the corners, which it hugs.
  const steps = Math.max(4, Math.round(width / 34));
  const top: [number, number][] = [[left, 9]];
  for (let i = 1; i < steps; i += 1) {
    const x = left + ((right - left) * i) / steps;
    const corner = Math.min(1, Math.min(x - left, right - x) / 44);
    top.push([x, -(5 + r() * 9) * corner]);
  }
  top.push([right, 9]);
  let path = `M${left} 9`;
  for (let i = 1; i < top.length; i += 1) {
    const [x0, y0] = top[i - 1]!;
    const [x1, y1] = top[i]!;
    const mid = (x0 + x1) / 2;
    path += `C${n(mid)} ${n(y0)} ${n(mid)} ${n(y1)} ${n(x1)} ${n(y1)}`;
  }
  // The underside: it droops over the edge, unevenly.
  const ice: string[] = [];
  let x = right;
  while (x > left + 14) {
    const w = 12 + r() * 26;
    const next = Math.max(left + 4, x - w);
    const droop = 3 + r() * 5;
    path += `Q${n((x + next) / 2)} ${n(droop * 2)} ${n(next)} ${n(2 + r() * 2)}`;
    if (r() < 0.3 && x < right - 26 && next > left + 26) {
      const at = (x + next) / 2;
      const long = 7 + r() * 9;
      const half = 1.4 + r() * 1.3;
      ice.push(
        `<path class="edge-ice" style="--order:${(0.6 + r() * 2.5).toFixed(2)}s" d="M${n(at - half)} ${n(droop - 1)}L${n(at)} ${n(droop + long)}L${n(at + half)} ${n(droop - 1)}z"/>`,
      );
    }
    x = next;
  }
  path += 'z';
  const [light, shade, line] = night
    ? ['#dcf0fb', '#7fb0cf', '#5b8db0']
    : ['#ffffff', '#cfe0f0', '#a9c4dd'];
  const id = `snow-${Math.round(width)}-${Math.floor(r() * 1e6)}`;
  return `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset=".35" stop-color="${light}"/><stop offset="1" stop-color="${shade}"/></linearGradient></defs><g fill="${night ? '#bfe3f5' : '#d9ebf8'}" stroke="${line}" stroke-width=".6">${ice.join('')}</g><path class="edge-snow" d="${path}" fill="url(#${id})" stroke="${line}" stroke-opacity=".55" stroke-width=".8"/>`;
}

export function edgeArt({ season, night }: Look, width: number, seed: number): string {
  const r = seeded(seed * 7919 + 17);
  for (let i = 0; i < 5; i += 1) r();
  let drawing: string;
  if (season === 'hiver') {
    drawing = snowCap(width, r, night);
  } else if (season === 'printemps') {
    const greens = night ? ['#4f7a6a', '#6a9a80', '#3a6458'] : ['#5fa843', '#86c95a', '#458a35'];
    drawing = meadow(
      width,
      r,
      (random) => {
        const roll = random();
        const grass = tuft(random, greens, 10);
        if (roll < 0.6) return grass;
        if (roll < 0.85) return grass + daisy(random, night ? '#cfc4ea' : '#ffffff', '#ffc83d');
        return grass + daisy(random, night ? '#d98ab5' : '#f58fb5', '#ffe27a');
      },
      24,
    );
  } else if (season === 'ete') {
    const greens = night ? ['#2f5a45', '#3f7352', '#234a3a'] : ['#6aa83a', '#8fc552', '#4c8a2f'];
    drawing = meadow(
      width,
      r,
      (random) => {
        const roll = random();
        const grass = tuft(random, greens, 13);
        if (roll < 0.55) return grass;
        if (roll < 0.8) return grass + wheat(random, night ? '#a5964f' : '#e0b040');
        return grass + poppy(random, night ? '#8a3a34' : '#ec4632');
      },
      25,
    );
  } else {
    const moss = night ? ['#4a4a24', '#5c5a2c'] : ['#8f8a3a', '#b09a45'];
    drawing = meadow(
      width,
      r,
      (random) => {
        const roll = random();
        const grass = tuft(random, moss, 7);
        if (roll < 0.55) return grass;
        if (roll < 0.8) {
          return (
            grass + mushroom(random, night ? '#a83a22' : '#cf4426', night ? '#cdb596' : '#f5e6cc')
          );
        }
        return acorn(random, night);
      },
      34,
    );
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${n(width)}" height="${ABOVE + BELOW}" viewBox="0 ${-ABOVE} ${n(width)} ${ABOVE + BELOW}">${drawing}</svg>`;
}

/* ------------------------------------------------------------------ the regular of the ranking */

/** Somebody lives on the ranking: a snail, a ladybird, a hedgehog, a robin. Drawn facing right. */
export function critter({ season, night }: Look): string {
  const dim = night ? ' style="filter:brightness(.78)"' : '';
  switch (season) {
    case 'printemps':
      return `<svg width="34" height="24" viewBox="0 0 34 24"${dim}><path d="M3 23q-1 -3 4 -3.4h14q4 0 5 -5.6q.6 -3 3 -3q2.8 0 2.6 3.4q-.6 8.4 -8 8.6z" fill="#e8c79a"/><path d="M28.5 11.500l-1.200 -6M30.600 11.500l1.200 -5.600" stroke="#e8c79a" stroke-width="1.200" stroke-linecap="round"/><circle cx="27.200" cy="5.200" r="1.200" fill="#4a2f22"/><circle cx="32" cy="5.600" r="1.200" fill="#4a2f22"/><circle cx="14" cy="12.500" r="8.500" fill="#d9709c"/><path d="M14 12.500m-6.200 0a6.200 6.200 0 1 1 6.200 6a4 4 0 1 1 -.500 -8a2.300 2.300 0 1 1 .800 4.500" fill="none" stroke="#8f3a63" stroke-width="1.500" stroke-linecap="round"/><path d="M28.600 16.200q1.200 .900 2.200 -.200" stroke="#8a5a3a" fill="none" stroke-width=".900" stroke-linecap="round"/></svg>`;
    case 'ete':
      return `<svg width="22" height="15" viewBox="0 0 22 15"${dim}><path d="M5 12v3M10 12.500v2.500M15 12v3" stroke="#2a1614" stroke-width="1.400" stroke-linecap="round"/><path d="M16 11.500a4.200 4.200 0 0 0 4.600 -4q-.6 -3 -4.600 -3.200z" fill="#2a1614"/><path d="M18.500 4.800q.8 -2.600 2.500 -2.800" stroke="#2a1614" fill="none" stroke-linecap="round"/><path d="M1 12.500q0 -10.500 8.500 -10.500t8 10.500z" fill="#e23a28"/><path d="M9.300 2v10.500" stroke="#2a1614" stroke-width=".9"/><circle cx="5.500" cy="6.500" r="1.500" fill="#2a1614"/><circle cx="12.800" cy="6" r="1.500" fill="#2a1614"/><circle cx="5" cy="10.500" r="1.200" fill="#2a1614"/><circle cx="13.800" cy="10.300" r="1.200" fill="#2a1614"/><circle cx="19" cy="7.500" r=".8" fill="#fff"/></svg>`;
    case 'automne':
      return `<svg width="38" height="25" viewBox="0 0 38 25"${dim}><path d="M10 21.500v3M15 22v2.500M24 22v2.500M28 21.500v3" stroke="#4a2c1a" stroke-width="2.200" stroke-linecap="round"/><path d="M25 22q-1 -9 4 -9.500q4 .5 8 7.500q.4 1.800 -2 2z" fill="#e3bd8e"/><path d="M1.500 21l2.700 -2.600l-2.200 -2.400l3.500 -1.100l-1 -3.300l3.600 .5l.2 -3.500l3.300 1.700l1.500 -3.200l2.500 2.600l2.800 -2.200l1.300 3.300l3.500 -.8l-.2 3.600l3.500 .8l-1.600 3l2.600 2.300q-2 3.800 -9 3.800h-10q-5 0 -7 -2.500z" fill="#6b4226"/><path d="M8 17l-2.500 -1.500M12 13l-1.500 -2.600M17 12l.2 -3M21 15l1.900 -2.200M14 18l-2.400 -1.800M19 19l1 -2.800" stroke="#a87648" stroke-width="1.100" stroke-linecap="round"/><circle cx="36.300" cy="20" r="1.500" fill="#2a1610"/><circle cx="30.500" cy="17" r="1.200" fill="#2a1610"/><path d="M12 8q1 -5 7 -5.500q-1 5.500 -7 5.500z" fill="#e8862a"/></svg>`;
    case 'hiver':
      return `<svg width="28" height="25" viewBox="0 0 28 25"${dim}><path d="M12 20v4.500M15.500 20v4.500M10.500 24.500h3M14 24.500h3" stroke="#6b4a34" stroke-width="1.200" stroke-linecap="round"/><path d="M8 13l-7.500 -1.500l1 3l7 2z" fill="#6b5038"/><path d="M6 14q1 -10.500 11 -11.500q7 0 7 6.500q0 11.500 -10 11.700q-7.500 -.4 -8 -6.700z" fill="#7d6248"/><path d="M12.500 20q-1.800 -5.500 3 -9.500q2 -5.500 6 -5q2.500 1 2.300 4.500q-.8 10 -11.300 10z" fill="#e8602c"/><path d="M12.500 20.300q4.500 .8 7.500 -3.300q-3.500 1 -7.200 .6z" fill="#fbf1e4"/><path d="M7.500 12q5 0 6 4q-3.500 2.600 -6.700 -.4z" fill="#5c4632"/><path d="M23.300 7.200l4 1.300l-3.700 1.200z" fill="#3a2c22"/><circle cx="20" cy="7" r="1.200" fill="#1b1410"/><circle cx="20.400" cy="6.600" r=".4" fill="#fff"/></svg>`;
  }
}
