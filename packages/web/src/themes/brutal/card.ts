import archivoBlack400 from '@fontsource/archivo-black/files/archivo-black-latin-400-normal.woff2?url';
import { dmSans, dmSansBold } from '../dmSans';
import type { CardStyle } from '../types';

const archivoBlack = { family: 'Archivo Black', weight: 400, width: 0.72, url: archivoBlack400 };

export const card: CardStyle = {
  display: archivoBlack,
  title: archivoBlack,
  body: dmSans,
  bodyBold: dmSansBold,
  radius: 12,
  light: {
    bg: '#fffdf5',
    panel: '#ffffff',
    ink: '#000000',
    soft: '#3a3a3a',
    hero: '#ffe14d',
    heroInk: '#000000',
    badge: '#ff5caa',
    badgeInk: '#000000',
    line: '#000000',
  },
  dark: {
    bg: '#0a0a0a',
    panel: '#1b1b1b',
    ink: '#ffffff',
    soft: '#d0d0d0',
    hero: '#ffe14d',
    heroInk: '#000000',
    badge: '#ff5caa',
    badgeInk: '#000000',
    line: '#ffffff',
  },
  background: (w, h, p) =>
    `<rect width="${w}" height="${h}" fill="${p.bg}"/><rect x="20" y="20" width="${w - 40}" height="${h - 40}" fill="none" stroke="${p.line}" stroke-width="10"/>`,
  // Hard offset shadow, thick border.
  box: ({ x, y, w, h, fill, radius }, p) =>
    `<rect x="${x + 14}" y="${y + 14}" width="${w}" height="${h}" rx="${radius}" fill="${p.line}"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${fill}" stroke="${p.line}" stroke-width="6"/>`,
};
