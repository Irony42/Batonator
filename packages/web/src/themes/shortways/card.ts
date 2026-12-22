import { buildNetwork } from '../../components/shortways/network';
import type { CardStyle } from '../types';

const FONTS = '/brands/shortways/fonts';
const metropolis = {
  family: 'Metropolis',
  weight: 800,
  width: 0.66,
  url: `${FONTS}/Metropolis-ExtraBold.woff2`,
};
const metropolisRegular = {
  family: 'Metropolis',
  weight: 400,
  width: 0.58,
  url: `${FONTS}/Metropolis-Regular.woff2`,
};
const metropolisBold = {
  family: 'Metropolis',
  weight: 700,
  width: 0.62,
  url: `${FONTS}/Metropolis-Bold.woff2`,
};

export const card: CardStyle = {
  display: metropolis,
  title: metropolis,
  body: metropolisRegular,
  bodyBold: metropolisBold,
  radius: 12,
  light: {
    bg: '#ffffff',
    panel: '#f4f8fb',
    ink: '#1f1f1f',
    soft: '#4a4f57',
    hero: '#2c4a8c',
    heroInk: '#ffffff',
    badge: '#f4f8fb',
    badgeInk: '#1f1f1f',
    line: '#2c4a8c',
  },
  dark: {
    bg: '#0f141a',
    panel: '#1b2430',
    ink: '#e9eef3',
    soft: '#aab6c2',
    hero: '#52c5f7',
    heroInk: '#0f141a',
    badge: '#1b2430',
    badgeInk: '#e9eef3',
    line: '#52c5f7',
  },
  // The page's network, under a brand-blue band as in the reports.
  background: (w, h, p, mode) =>
    `<rect width="${w}" height="${h}" fill="${p.bg}"/>${network(w, h, p.bg, mode === 'dark' ? 0.25 : 0.3)}<rect width="${w}" height="16" fill="${p.line}"/>`,
};

function network(w: number, h: number, paper: string, opacity: number): string {
  const knots = buildNetwork(w, h, 529);
  const at = (n: number) => n.toFixed(1);
  const links = knots.flatMap(({ home, links }, i) =>
    links
      .filter((j) => j > i)
      .map((j) => {
        const to = knots[j]!.home;
        return `<path d="M${at(home.x)} ${at(home.y)}L${at(to.x)} ${at(to.y)}"/>`;
      }),
  );
  const rings = knots.map(
    ({ home, r, hub }) =>
      `<circle cx="${at(home.x)}" cy="${at(home.y)}" r="${at(r * 1.4)}" fill="${paper}" stroke-width="${hub ? 8 : 4}"/>`,
  );
  return `<g stroke="#38abdd" stroke-width="2" opacity="${opacity}">${links.join('')}${rings.join('')}</g>`;
}
