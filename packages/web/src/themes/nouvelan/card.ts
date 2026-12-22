import playfair700 from '@fontsource/playfair-display/files/playfair-display-latin-700-normal.woff2?url';
import { dmSans, dmSansBold } from '../dmSans';
import { snow } from '../snow';
import type { CardStyle } from '../types';

const playfair = { family: 'Playfair Display', weight: 700, width: 0.6, url: playfair700 };

export const card: CardStyle = {
  // Big numbers in DM Sans: Playfair's own figures are old-style.
  display: dmSansBold,
  title: playfair,
  body: dmSans,
  bodyBold: dmSansBold,
  radius: 30,
  // Light: « Champagne », dark: « Minuit doré ».
  light: {
    bg: '#fbf6ea',
    panel: '#fffdf7',
    ink: '#2a1b06',
    soft: '#6b5330',
    hero: '#e3b95c',
    heroInk: '#1f1404',
    badge: '#1b1209',
    badgeInk: '#fff4cf',
    line: '#b8862b',
  },
  dark: {
    bg: '#070814',
    panel: '#15163a',
    ink: '#f7f1e1',
    soft: '#c8bfa8',
    hero: '#f3d77a',
    heroInk: '#1a1204',
    badge: '#26205a',
    badgeInk: '#f7f1e1',
    line: '#f3d77a',
  },
  // A firework over the night's stars, or champagne bubbles over ivory.
  background: (w, h, p, mode) =>
    `<rect width="${w}" height="${h}" fill="${p.bg}"/>${
      mode === 'dark'
        ? `${snow(w, h, '#ffffff')}${firework(w - 190, 190, 120, p.line)}`
        : bubbles(w, h, p.line)
    }`,
};

/** A burst of gold: rays from a point, a bright heart. */
function firework(cx: number, cy: number, r: number, colour: string): string {
  const rays = Array.from({ length: 24 }, (_, i) => {
    const a = (Math.PI * 2 * i) / 24;
    const inner = r * 0.35;
    const outer = i % 2 ? r * 0.8 : r;
    const p = (d: number, f: (x: number) => number, c: number) => (c + d * f(a)).toFixed(1);
    return `<line x1="${p(inner, Math.cos, cx)}" y1="${p(inner, Math.sin, cy)}" x2="${p(outer, Math.cos, cx)}" y2="${p(outer, Math.sin, cy)}"/>`;
  }).join('');
  return `<g stroke="${colour}" stroke-width="5" stroke-linecap="round" opacity="0.55">${rays}</g><circle cx="${cx}" cy="${cy}" r="10" fill="${colour}" opacity="0.8"/>`;
}

/** Champagne bubbles, rising the same way on every card. */
function bubbles(w: number, h: number, colour: string): string {
  return Array.from({ length: 30 }, (_, i) => {
    const cx = ((i * 7919) % 997) / 997;
    const cy = ((i * 6271) % 991) / 991;
    const r = 6 + (i % 5) * 4;
    return `<circle cx="${(cx * w).toFixed(0)}" cy="${(80 + cy * (h - 160)).toFixed(0)}" r="${r}" fill="none" stroke="${colour}" stroke-width="3" opacity="0.3"/>`;
  }).join('');
}
