import mountains700 from '@fontsource/mountains-of-christmas/files/mountains-of-christmas-latin-700-normal.woff2?url';
import { dmSans, dmSansBold } from '../dmSans';
import { snow } from '../snow';
import type { CardStyle } from '../types';
import { DECORATIONS } from './decorations';

const mountains = { family: 'Mountains of Christmas', weight: 700, width: 0.56, url: mountains700 };

export const card: CardStyle = {
  // Big numbers in DM Sans: Mountains of Christmas has old-style figures (« 10 » reads « 1o »).
  display: dmSansBold,
  title: mountains,
  body: dmSans,
  bodyBold: dmSansBold,
  radius: 24,
  light: {
    bg: '#f6efe3',
    panel: '#fffaf2',
    ink: '#2a1a14',
    soft: '#66503f',
    hero: '#b3202a',
    heroInk: '#fff8ef',
    badge: '#1e6b3c',
    badgeInk: '#fff8ef',
    line: '#b3202a',
  },
  dark: {
    bg: '#0f2118',
    panel: '#172c21',
    ink: '#f6efe3',
    soft: '#b8c7bb',
    hero: '#9e1c25',
    heroInk: '#fff8ef',
    badge: '#1e6b3c',
    badgeInk: '#fff8ef',
    line: '#ff8d8d',
  },
  // Snow on cream wool (or the pine night) under a Fair Isle band; the brand line keeps the foot.
  background: (w, h, p) =>
    `<rect width="${w}" height="${h}" fill="${p.bg}"/>${snow(w, h, p.line)}${fairIsle(w, 0)}${h > w ? hung(w) : ''}`,
  // A knitted patch: the seam stitched just inside the edge.
  box: ({ x, y, w, h, fill, radius }, p) => {
    const seam = fill === p.panel ? p.line : '#fff8ef';
    return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${fill}"/><rect x="${x + 14}" y="${y + 14}" width="${w - 28}" height="${h - 28}" rx="${Math.max(0, radius - 10)}" fill="none" stroke="${seam}" stroke-width="4" stroke-dasharray="14 10" opacity="0.7"/>`;
  },
};

/** Felt decorations tied to the band, where the taller card leaves it free. */
function hung(w: number): string {
  return [0, 1, 3, 4]
    .map((which, i) => {
      const { felt, fill, sewn } = DECORATIONS[which]!;
      const parts = sewn.map(([d, colour, line]) =>
        line
          ? `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${line}"/>`
          : `<path d="${d}" fill="${colour}"/>`,
      );
      return `<g transform="translate(${w - 420 + i * 96} ${i % 2 ? 66 : 56}) scale(0.62)" stroke-linecap="round" stroke-linejoin="round"><path d="M50 -30V8" stroke="#e8b33a" stroke-width="3"/><path d="${felt}" fill="${fill}"/>${parts.join('')}</g>`;
    })
    .join('');
}

/** The jumper's band: fir trees and snowflakes knitted on red, 16 × 12 stitches of 4 px, repeated. */
function fairIsle(w: number, y: number): string {
  const red = '#b3202a';
  const cream = '#fff8ef';
  const green = '#1e6b3c';
  const tree: Record<number, number[]> = {
    3: [4],
    4: [3, 4, 5],
    5: [2, 3, 4, 5, 6],
    6: [3, 4, 5],
    7: [2, 3, 4, 5, 6],
    8: [1, 2, 3, 4, 5, 6, 7],
  };
  const flake: Record<number, number[]> = {
    3: [12],
    4: [10, 12, 14],
    5: [11, 12, 13],
    6: [9, 10, 11, 12, 13, 14, 15],
    7: [11, 12, 13],
    8: [10, 12, 14],
    9: [12],
  };
  const stitch = (sx: number, sy: number, fill: string) =>
    `<rect x="${sx * 4}" y="${sy * 4}" width="4" height="4" fill="${fill}"/>`;
  const cells: string[] = [];
  for (let sx = 0; sx < 16; sx++) {
    cells.push(stitch(sx, sx % 2 ? 10 : 1, cream));
  }
  for (const [row, xs] of Object.entries(tree))
    xs.forEach((sx) => cells.push(stitch(sx, +row, green)));
  for (const [row, xs] of Object.entries(flake))
    xs.forEach((sx) => cells.push(stitch(sx, +row, cream)));
  cells.push(stitch(4, 9, cream)); // the tree's trunk
  const motif = cells.join('');
  const repeats = Array.from(
    { length: Math.ceil(w / 64) },
    (_, i) => `<g transform="translate(${i * 64} ${y})">${motif}</g>`,
  ).join('');
  return `<rect y="${y}" width="${w}" height="48" fill="${red}"/>${repeats}`;
}
