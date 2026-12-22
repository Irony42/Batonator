import pressStart400 from '@fontsource/press-start-2p/files/press-start-2p-latin-400-normal.woff2?url';
import silkscreen400 from '@fontsource/silkscreen/files/silkscreen-latin-400-normal.woff2?url';
import spaceGrotesk500 from '@fontsource/space-grotesk/files/space-grotesk-latin-500-normal.woff2?url';
import spaceGrotesk700 from '@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff2?url';
import type { CardStyle } from '../types';

const pressStart = { family: 'Press Start 2P', weight: 400, width: 1, url: pressStart400 };
const silkscreen = { family: 'Silkscreen', weight: 400, width: 0.8, url: silkscreen400 };
const spaceGrotesk = { family: 'Space Grotesk', weight: 500, width: 0.58, url: spaceGrotesk500 };
const spaceGroteskBold = { family: 'Space Grotesk', weight: 700, width: 0.6, url: spaceGrotesk700 };

export const card: CardStyle = {
  display: pressStart,
  title: silkscreen,
  body: spaceGrotesk,
  bodyBold: spaceGroteskBold,
  radius: 0,
  light: {
    bg: '#fff4d6',
    panel: '#ffffff',
    ink: '#1a0b3b',
    soft: '#54437c',
    hero: '#05010f',
    heroInk: '#39ff14',
    badge: '#ff2e97',
    badgeInk: '#0d0221',
    line: '#00b8c8',
  },
  dark: {
    bg: '#0d0221',
    panel: '#140632',
    ink: '#f5efff',
    soft: '#b8a9df',
    hero: '#05010f',
    heroInk: '#f9f871',
    badge: '#ff2e97',
    badgeInk: '#0d0221',
    line: '#00f0ff',
  },
  // Scanlines in a double neon frame.
  background: (w, h, p) => {
    const lines = Array.from({ length: Math.ceil(h / 8) }, (_, i) =>
      i % 2 ? '' : `<rect y="${i * 8}" width="${w}" height="3" fill="${p.line}" opacity="0.06"/>`,
    ).join('');
    return `<rect width="${w}" height="${h}" fill="${p.bg}"/>${lines}<rect x="20" y="20" width="${w - 40}" height="${h - 40}" fill="none" stroke="${p.line}" stroke-width="8"/><rect x="36" y="36" width="${w - 72}" height="${h - 72}" fill="none" stroke="${p.badge}" stroke-width="4"/>`;
  },
  box: ({ x, y, w, h, fill }, p, mode) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${mode === 'dark' ? p.line : p.ink}" stroke-width="6"/>`,
};
