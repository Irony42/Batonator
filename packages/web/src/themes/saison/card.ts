import caprasimo400 from '@fontsource/caprasimo/files/caprasimo-latin-400-normal.woff2?url';
import type { Theme } from '../../colorMode';
import { seeded } from '../../components/season/seeded';
import type { SeasonName } from '../../season';
import { dmSans, dmSansBold } from '../dmSans';
import type { CardPalette, CardStyle } from '../types';

const caprasimo = { family: 'Caprasimo', weight: 400, width: 0.66, url: caprasimo400 };

// The colours of theme.css, season by season.
const PALETTES: Record<SeasonName, Record<Theme, CardPalette>> = {
  printemps: {
    light: {
      bg: '#f9e9f0',
      panel: '#fffafc',
      ink: '#3b1730',
      soft: '#6f4a62',
      hero: '#ffc9dc',
      heroInk: '#3b1730',
      badge: '#38702f',
      badgeInk: '#ffffff',
      line: '#efc9d8',
    },
    dark: {
      bg: '#150f2e',
      panel: '#241a42',
      ink: '#ffeef5',
      soft: '#d3b6cf',
      hero: '#ffa6c9',
      heroInk: '#2a0f24',
      badge: '#40235c',
      badgeInk: '#ffeef5',
      line: '#5a4180',
    },
  },
  ete: {
    light: {
      bg: '#d8f1f7',
      panel: '#fffdf6',
      ink: '#0b3350',
      soft: '#3f6075',
      hero: '#ffd24a',
      heroInk: '#0b3350',
      badge: '#0b6a86',
      badgeInk: '#ffffff',
      line: '#bfe0e6',
    },
    dark: {
      bg: '#071527',
      panel: '#10262f',
      ink: '#f3f8e6',
      soft: '#b3c9b8',
      hero: '#d8f26a',
      heroInk: '#12210a',
      badge: '#144048',
      badgeInk: '#f3f8e6',
      line: '#2f5557',
    },
  },
  automne: {
    light: {
      bg: '#f9e6c6',
      panel: '#fffaf0',
      ink: '#3b1a0a',
      soft: '#74492e',
      hero: '#f3a83c',
      heroInk: '#3b1a0a',
      badge: '#5e2413',
      badgeInk: '#ffeeda',
      line: '#e8c795',
    },
    dark: {
      bg: '#150a12',
      panel: '#2a1517',
      ink: '#ffeeda',
      soft: '#dbb596',
      hero: '#ffa548',
      heroInk: '#2a1005',
      badge: '#4f2412',
      badgeInk: '#ffeeda',
      line: '#6b3a28',
    },
  },
  hiver: {
    light: {
      bg: '#e3eef7',
      panel: '#fbfdff',
      ink: '#12304a',
      soft: '#48667f',
      hero: '#c4e0f4',
      heroInk: '#12304a',
      badge: '#1d4e74',
      badgeInk: '#ffffff',
      line: '#c3d8e8',
    },
    dark: {
      bg: '#050d1e',
      panel: '#0e2238',
      ink: '#eaf6ff',
      soft: '#a9c5d9',
      hero: '#7df0c4',
      heroInk: '#04231c',
      badge: '#123f57',
      badgeInk: '#eaf6ff',
      line: '#2c5270',
    },
  },
};

/** What falls on the card: petals, suns, leaves, snowflakes. Drawn 2 wide. */
const SHAPES: Record<SeasonName, string> = {
  printemps: '<path d="M0 1C.9 .4 .8 -.7 .2 -.9L0 -.7L-.2 -.9C-.8 -.7 -.9 .4 0 1z"/>',
  ete: '<circle r=".5"/><path d="M0 -.7V-1M0 .7V1M.7 0H1M-.7 0H-1M.5 .5L.7 .7M-.5 -.5L-.7 -.7M.5 -.5L.7 -.7M-.5 .5L-.7 .7" stroke-width=".16" stroke-linecap="round"/>',
  automne:
    '<path d="M0 -1L.15 -.6L.35 -.7L.3 -.3L.8 -.5L.65 -.25L1 -.1L.5 .1L.6 .3L.06 .3L.12 1H-.02L-.06 .3L-.6 .3L-.5 .1L-1 -.1L-.65 -.25L-.8 -.5L-.3 -.3L-.35 -.7L-.15 -.6z"/>',
  hiver:
    '<path d="M0 -1V1M-.87 -.5L.87 .5M-.87 .5L.87 -.5M-.25 -.8L0 -.55L.25 -.8M-.25 .8L0 .55L.25 .8" fill="none" stroke-width=".17" stroke-linecap="round"/>',
};
const FIREFLY = '<circle r=".4"/><circle r="1" opacity=".25"/>';

function falling(season: SeasonName, w: number, h: number, p: CardPalette, mode: Theme): string {
  const r = seeded(1604);
  const shape = season === 'ete' && mode === 'dark' ? FIREFLY : SHAPES[season];
  return Array.from({ length: 34 }, () => {
    const size = 14 + r() * 34;
    return `<g transform="translate(${(r() * w).toFixed(0)} ${(r() * h).toFixed(0)}) rotate(${(r() * 360).toFixed(0)}) scale(${size.toFixed(1)})" fill="${p.hero}" stroke="${p.hero}" stroke-width="0" opacity="${(mode === 'dark' ? 0.16 + r() * 0.2 : 0.4 + r() * 0.4).toFixed(2)}">${shape}</g>`;
  }).join('');
}

/** The hills at the foot of the card. */
function hills(w: number, h: number, p: CardPalette): string {
  return `<path d="M0 ${h - 250}Q${w * 0.3} ${h - 390} ${w * 0.62} ${h - 240}T${w} ${h - 300}V${h}H0z" fill="${p.line}" opacity=".5"/><path d="M0 ${h - 130}Q${w * 0.35} ${h - 90} ${w * 0.6} ${h - 160}T${w} ${h - 150}V${h}H0z" fill="${p.line}" opacity=".6"/>`;
}

export function cardOf(season: SeasonName): CardStyle {
  return {
    display: caprasimo,
    title: caprasimo,
    body: dmSans,
    bodyBold: dmSansBold,
    radius: 40,
    ...PALETTES[season],
    background: (w, h, p, mode) =>
      `<rect width="${w}" height="${h}" fill="${p.bg}"/>${hills(w, h, p)}${falling(season, w, h, p, mode)}`,
  };
}
