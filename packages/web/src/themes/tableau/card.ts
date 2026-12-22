import caveat700 from '@fontsource/caveat/files/caveat-latin-700-normal.woff2?url';
import inter400 from '@fontsource/inter/files/inter-latin-400-normal.woff2?url';
import inter700 from '@fontsource/inter/files/inter-latin-700-normal.woff2?url';
import type { CardPalette, CardStyle } from '../types';
import { DOODLES } from './doodles';

const caveat = { family: 'Caveat', weight: 700, width: 0.42, url: caveat700 };
const inter = { family: 'Inter', weight: 400, width: 0.56, url: inter400 };
const interBold = { family: 'Inter', weight: 700, width: 0.6, url: inter700 };

export const card: CardStyle = {
  display: caveat,
  title: caveat,
  body: inter,
  bodyBold: interBold,
  radius: 16,
  light: {
    bg: '#c7ccd2',
    panel: '#fdfdfb',
    ink: '#1f2a44',
    soft: '#5b6475',
    hero: '#fdfdfb',
    heroInk: '#d23b3b',
    badge: '#fff1a6',
    badgeInk: '#2b2b2b',
    line: '#2357c6',
  },
  dark: {
    bg: '#5a4632',
    panel: '#1f242b',
    ink: '#eef1f5',
    soft: '#a7b0bc',
    hero: '#1f242b',
    heroInk: '#ff8a7a',
    badge: '#e9d77c',
    badgeInk: '#2b2b2b',
    line: '#f2f4f7',
  },
  // The whiteboard (or slate) in its frame.
  background: (w, h, p) =>
    `<rect width="${w}" height="${h}" fill="${p.bg}"/><rect x="24" y="24" width="${w - 48}" height="${h - 48}" rx="18" fill="${p.panel}"/>${doodles(w, h, p)}${tally(w, p)}`,
  box: ({ x, y, w, h, fill, radius }, p) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${fill}" stroke="${p.line}" stroke-width="4" stroke-dasharray="${fill === p.badge ? '0' : '18 10'}"/>`,
};

/** Five bâtons, the fifth across: the board's own drawing, in a corner. */
function tally(w: number, p: CardPalette): string {
  const x = w - 230;
  const y = 70;
  const bars = [0, 1, 2, 3]
    .map((i) => `<line x1="${x + i * 32}" y1="${y}" x2="${x + i * 32 + 6}" y2="${y + 100}"/>`)
    .join('');
  return `<g stroke="${p.line}" stroke-width="9" stroke-linecap="round" opacity="0.5">${bars}<line x1="${x - 20}" y1="${y + 70}" x2="${x + 120}" y2="${y + 30}"/></g>`;
}

/** The board's doodles, faint, where the card leaves the board free. */
function doodles(w: number, h: number, p: CardPalette): string {
  const places = [
    [2, w - 500, 240, 8],
    [0, w - 340, 270, -7],
    [6, w - 180, 240, 6],
    [3, 56, h - 210, -8],
    [9, w - 150, h - 215, 10],
  ] as const;
  const drawn = places.map(([which, x, y, turn]) => {
    const strokes = DOODLES[which]!.map((d) => `<path d="${d}"/>`).join('');
    return `<g transform="translate(${x} ${y}) rotate(${turn} 50 50)">${strokes}</g>`;
  });
  return `<g fill="none" stroke="${p.line}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" opacity="0.22">${drawn.join('')}</g>`;
}
