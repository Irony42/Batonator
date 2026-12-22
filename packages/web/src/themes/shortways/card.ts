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
  // A brand-blue band along the top, as in the reports.
  background: (w, h, p) =>
    `<rect width="${w}" height="${h}" fill="${p.bg}"/><rect width="${w}" height="16" fill="${p.line}"/>`,
};
