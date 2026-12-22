import bricolage800 from '@fontsource/bricolage-grotesque/files/bricolage-grotesque-latin-800-normal.woff2?url';
import shrikhand400 from '@fontsource/shrikhand/files/shrikhand-latin-400-normal.woff2?url';
import { dmSans, dmSansBold } from '../dmSans';
import type { CardStyle } from '../types';

const shrikhand = { family: 'Shrikhand', weight: 400, width: 0.72, url: shrikhand400 };
const bricolage = { family: 'Bricolage Grotesque', weight: 800, width: 0.62, url: bricolage800 };

export const card: CardStyle = {
  display: shrikhand,
  title: bricolage,
  body: dmSans,
  bodyBold: dmSansBold,
  radius: 28,
  light: {
    bg: '#f6f1e7',
    panel: '#fffdf6',
    ink: '#2a1e1a',
    soft: '#6b5b52',
    hero: '#ff8fb1',
    heroInk: '#2a1e1a',
    badge: '#c8a8ff',
    badgeInk: '#2a1e1a',
    line: '#ffe27a',
  },
  dark: {
    bg: '#1b1a2e',
    panel: '#2a2945',
    ink: '#f4effa',
    soft: '#b9b4d6',
    hero: '#ff8fb1',
    heroInk: '#2a1e1a',
    badge: '#c8a8ff',
    badgeInk: '#2a1e1a',
    line: '#ffe27a',
  },
  background: (w, h, p) =>
    `<rect width="${w}" height="${h}" fill="${p.bg}"/>${star(w - 150, 150, 70, p.line, -12)}${star(110, h - 120, 44, p.badge, 18)}`,
  // A sticker: white outline and a soft shadow.
  box: ({ x, y, w, h, fill, radius }) =>
    `<rect x="${x + 6}" y="${y + 10}" width="${w}" height="${h}" rx="${radius}" fill="#000" opacity="0.15"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${fill}" stroke="#ffffff" stroke-width="10"/>`,
};

function star(cx: number, cy: number, r: number, fill: string, rotate: number): string {
  const points = Array.from({ length: 10 }, (_, i) => {
    const radius = i % 2 ? r * 0.45 : r;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    return `${(cx + radius * Math.cos(a)).toFixed(1)},${(cy + radius * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
  return `<polygon points="${points}" fill="${fill}" stroke="#ffffff" stroke-width="8" stroke-linejoin="round" transform="rotate(${rotate} ${cx} ${cy})"/>`;
}
