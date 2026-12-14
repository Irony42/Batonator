// The Rewind share card as an SVG string, in every theme, light or dark. Pure: the fonts and the
// logo come in as CSS and a data URL (shareCardImage.ts loads them and turns the SVG into a PNG).
// It only reads a RewindCard, which names nobody but the member who shares it.
import type { RewindCard } from '@batonator/domain';
import type { Theme } from './colorMode';
import { ofName, plural } from './format';
import { THEMES, wordsOf } from './themes';
import { ordinal } from './themes/words';

export type CardFormat = 'story' | 'square';

export const CARD_FORMATS: Record<CardFormat, { label: string; width: number; height: number }> = {
  story: { label: 'Story (1080 × 1920)', width: 1080, height: 1920 },
  square: { label: 'Carré (1080 × 1080)', width: 1080, height: 1080 },
};

export interface CardOptions {
  themeId: string;
  mode: Theme;
  format: CardFormat;
  /** @font-face rules with the fonts inlined: an SVG drawn as an image cannot fetch any. */
  fontCss?: string;
  /** The Shortways logo as a data URL, for the Shortways theme. */
  logo?: string;
}

interface Font {
  family: string;
  weight: number;
  /** Average glyph width in em, to fit a line without measuring it. Errs on the wide side. */
  width: number;
}

interface Palette {
  bg: string;
  panel: string;
  ink: string;
  soft: string;
  /** The hero block: a fill and the text drawn on it. */
  hero: string;
  heroInk: string;
  /** The archetype block. */
  badge: string;
  badgeInk: string;
  line: string;
}

export interface CardStyle {
  display: Font;
  title: Font;
  body: Font;
  bodyBold: Font;
  radius: number;
  light: Palette;
  dark: Palette;
}

const caveat = { family: 'Caveat', weight: 700, width: 0.42 };
const inter = { family: 'Inter', weight: 400, width: 0.56 };
const interBold = { ...inter, weight: 700, width: 0.6 };
const metropolis = { family: 'Metropolis', weight: 800, width: 0.66 };
const metropolisRegular = { family: 'Metropolis', weight: 400, width: 0.58 };
const metropolisBold = { family: 'Metropolis', weight: 700, width: 0.62 };
const pressStart = { family: 'Press Start 2P', weight: 400, width: 1 };
const silkscreen = { family: 'Silkscreen', weight: 400, width: 0.8 };
const spaceGrotesk = { family: 'Space Grotesk', weight: 500, width: 0.58 };
const spaceGroteskBold = { ...spaceGrotesk, weight: 700, width: 0.6 };
const archivoBlack = { family: 'Archivo Black', weight: 400, width: 0.72 };
const dmSans = { family: 'DM Sans', weight: 500, width: 0.56 };
const dmSansBold = { ...dmSans, weight: 700, width: 0.6 };
const shrikhand = { family: 'Shrikhand', weight: 400, width: 0.72 };
const bricolage = { family: 'Bricolage Grotesque', weight: 800, width: 0.62 };
const mountains = { family: 'Mountains of Christmas', weight: 700, width: 0.56 };
const playfair = { family: 'Playfair Display', weight: 700, width: 0.6 };

// The tokens of each theme's CSS (themes/*.css, styles/tokens.css), for the card. The CSS
// variables live on :root, so a card in another theme than the page's cannot read them.
export const CARD_STYLES: Record<string, CardStyle> = {
  tableau: {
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
  },
  shortways: {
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
  },
  arcade: {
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
  },
  brutal: {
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
  },
  stickers: {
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
  },
  pullmoche: {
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
  },
  nouvelan: {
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
  },
};

/** The fonts a card in this theme uses, to inline them. */
export function cardFonts(themeId: string): Font[] {
  const style = styleOf(themeId);
  const all = [style.display, style.title, style.body, style.bodyBold];
  return all.filter(
    (f, i) => all.findIndex((g) => g.family === f.family && g.weight === f.weight) === i,
  );
}

function styleOf(themeId: string): CardStyle {
  return CARD_STYLES[themeId] ?? CARD_STYLES.tableau!;
}

export function cardFileName(card: RewindCard, format: CardFormat): string {
  return `batonator-rewind-${card.period.key}-${format}.png`;
}

/** What the card says, for the preview's text alternative and the share sheet. */
export function cardSummary(card: RewindCard): string {
  return [
    `Rewind ${card.period.label} ${ofName(card.name)}`,
    plural(card.received, 'bâton reçu', 'bâtons reçus'),
    `${ordinal(card.rank)} sur ${card.memberCount}`,
    `plus longue série : ${plural(card.longestStreak, 'jour', 'jours')}`,
    `${card.archetype.title}. ${card.archetype.line}`,
  ].join(', ');
}

export function cardSvg(card: RewindCard, options: CardOptions): string {
  const style = styleOf(options.themeId);
  const p = style[options.mode];
  const { width, height } = CARD_FORMATS[options.format];
  const theme = THEMES.find((t) => t.id === options.themeId) ?? THEMES[0]!;
  const kicker = `${wordsOf(theme).rewindTitle} ${card.period.label}${
    card.period.complete ? '' : ' · en cours'
  }`;
  const story = options.format === 'story';
  const m = story ? 90 : 70;
  const inner = width - 2 * m;
  const t = (
    text: string,
    x: number,
    y: number,
    font: Font,
    size: number,
    fill: string,
    attrs = '',
  ) =>
    `<text x="${x}" y="${y}" font-family="${esc(`'${font.family}'`)}" font-weight="${font.weight}" font-size="${size}" fill="${fill}"${attrs}>${esc(text)}</text>`;
  const fitted = (text: string, font: Font, max: number, maxWidth: number) =>
    Math.min(max, Math.floor(maxWidth / (Math.max(1, [...text].length) * font.width)));

  const parts: string[] = [];
  const box = (x: number, y: number, w: number, h: number, fill: string) =>
    parts.push(boxSvg(options.themeId, options.mode, x, y, w, h, fill, p, style.radius));

  // Background and the theme's frame.
  parts.push(backgroundSvg(options.themeId, width, height, p));

  // Header: kicker, name.
  const kickerSize = fitted(kicker, style.bodyBold, story ? 44 : 36, inner);
  parts.push(
    t(
      kicker.toUpperCase(),
      m,
      story ? 170 : 100,
      style.bodyBold,
      kickerSize,
      p.soft,
      ' letter-spacing="2"',
    ),
  );
  const nameLines = wrap(card.name, story ? 2 : 1, (line) =>
    fitted(line, style.title, story ? 120 : 80, inner),
  );
  const nameSize = Math.min(
    ...nameLines.map((l) => fitted(l, style.title, story ? 120 : 80, inner)),
  );
  let y = (story ? 170 : 100) + nameSize * 1.1 + 10;
  for (const line of nameLines) {
    parts.push(t(line, m, y, style.title, nameSize, p.ink));
    y += nameSize * 1.05;
  }

  const received = String(card.received);
  const receivedLabel = card.received > 1 ? 'bâtons reçus' : 'bâton reçu';
  const rank = `${ordinal(card.rank)} sur ${card.memberCount}`;
  const streak = plural(card.longestStreak, 'jour', 'jours');

  if (story) {
    const heroY = Math.max(470, y + 20);
    box(m, heroY, inner, 560, p.hero);
    const bigSize = fitted(received, style.display, 320, inner - 120);
    parts.push(
      t(
        received,
        width / 2,
        heroY + 300 + bigSize * 0.3,
        style.display,
        bigSize,
        p.heroInk,
        ' text-anchor="middle"',
      ),
    );
    parts.push(
      t(
        receivedLabel,
        width / 2,
        heroY + 500,
        style.bodyBold,
        56,
        p.heroInk,
        ' text-anchor="middle"',
      ),
    );

    const statY = heroY + 620;
    const half = (inner - 40) / 2;
    stat(m, statY, half, 'Rang', rank);
    stat(m + half + 40, statY, half, 'Plus longue série', streak);

    const archY = statY + 320;
    archetype(m, archY, inner, height - 190 - archY, 64, 44);
    parts.push(
      t(
        'On rit des blagues, pas des personnes.',
        width / 2,
        height - 90,
        style.body,
        38,
        p.soft,
        ' text-anchor="middle"',
      ),
    );
  } else {
    const heroY = Math.max(230, y - nameSize * 1.05 + 40);
    const left = 440;
    box(m, heroY, left, 400, p.hero);
    const bigSize = fitted(received, style.display, 230, left - 60);
    parts.push(
      t(
        received,
        m + left / 2,
        heroY + 215 + bigSize * 0.3,
        style.display,
        bigSize,
        p.heroInk,
        ' text-anchor="middle"',
      ),
    );
    parts.push(
      t(
        receivedLabel,
        m + left / 2,
        heroY + 360,
        style.bodyBold,
        42,
        p.heroInk,
        ' text-anchor="middle"',
      ),
    );
    const rightX = m + left + 40;
    const rightW = inner - left - 40;
    stat(rightX, heroY, rightW, 'Rang', rank, 180);
    stat(rightX, heroY + 220, rightW, 'Plus longue série', streak, 180);
    const archY = heroY + 430;
    archetype(m, archY, inner, height - 80 - archY, 52, 34);
  }

  if (options.themeId === 'shortways' && options.logo) {
    // White logo on its own badge colour, as in the top bar.
    const size = story ? 120 : 96;
    const x = width - m - size;
    const ly = story ? 70 : 40;
    parts.push(
      `<rect x="${x}" y="${ly}" width="${size}" height="${size}" rx="${style.radius}" fill="#2c4a8c"/>`,
    );
    parts.push(
      `<image href="${esc(options.logo)}" x="${x + 14}" y="${ly + 14}" width="${size - 28}" height="${size - 28}" preserveAspectRatio="xMidYMid meet"/>`,
    );
  }

  const brand = story ? 'BATONATOR' : 'BATONATOR · On rit des blagues, pas des personnes.';
  parts.push(
    t(
      brand,
      width - m,
      story ? height - 40 : height - 44,
      style.bodyBold,
      story ? 30 : 24,
      p.soft,
      ' text-anchor="end" letter-spacing="2"',
    ),
  );

  const css = options.fontCss ? `<style>${options.fontCss}</style>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img"><title>${esc(cardSummary(card))}</title>${css}${parts.join('')}</svg>`;

  function stat(x: number, sy: number, w: number, label: string, value: string, h = 260) {
    box(x, sy, w, h, p.panel);
    parts.push(t(label, x + 40, sy + 70, style.bodyBold, story ? 38 : 32, p.soft));
    const size = fitted(value, style.display, story ? 96 : 80, w - 80);
    parts.push(t(value, x + 40, sy + h - 50, style.display, size, p.ink));
  }

  function archetype(
    x: number,
    ay: number,
    w: number,
    h: number,
    titleMax: number,
    lineSize: number,
  ) {
    box(x, ay, w, h, p.badge);
    parts.push(t('Archétype', x + 40, ay + 70, style.bodyBold, story ? 38 : 30, p.badgeInk));
    const titleSize = fitted(card.archetype.title, style.title, titleMax, w - 80);
    parts.push(
      t(
        card.archetype.title,
        x + 40,
        ay + 80 + titleSize * 1.1,
        style.title,
        titleSize,
        p.badgeInk,
      ),
    );
    const lines = wrap(card.archetype.line, 2, (line) =>
      fitted(line, style.body, lineSize, w - 80) >= lineSize ? lineSize : 0,
    );
    let ly = ay + 80 + titleSize * 1.1 + lineSize * 1.5;
    for (const line of lines) {
      parts.push(
        t(line, x + 40, ly, style.body, fitted(line, style.body, lineSize, w - 80), p.badgeInk),
      );
      ly += lineSize * 1.3;
    }
  }
}

/** Splits on spaces into at most `max` lines, each as large as `sizeOf` allows. */
function wrap(text: string, max: number, sizeOf: (line: string) => number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (max <= 1 || words.length < 2) return [text];
  const full = sizeOf(text);
  let best: string[] = [text];
  let bestSize = full;
  const longest = (lines: string[]) => Math.max(...lines.map((l) => l.length));
  // Two lines: try every break and keep the one that lets the text be biggest, then the most
  // balanced one.
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
    const size = Math.min(...lines.map(sizeOf));
    if (
      size > bestSize ||
      (best.length > 1 && size === bestSize && longest(lines) < longest(best))
    ) {
      best = lines;
      bestSize = size;
    }
  }
  return best;
}

function backgroundSvg(themeId: string, w: number, h: number, p: Palette): string {
  switch (themeId) {
    case 'tableau':
      // The whiteboard (or slate) in its frame.
      return `<rect width="${w}" height="${h}" fill="${p.bg}"/><rect x="24" y="24" width="${w - 48}" height="${h - 48}" rx="18" fill="${p.panel}"/>${tally(w, p)}`;
    case 'arcade': {
      const lines = Array.from({ length: Math.ceil(h / 8) }, (_, i) =>
        i % 2 ? '' : `<rect y="${i * 8}" width="${w}" height="3" fill="${p.line}" opacity="0.06"/>`,
      ).join('');
      return `<rect width="${w}" height="${h}" fill="${p.bg}"/>${lines}<rect x="20" y="20" width="${w - 40}" height="${h - 40}" fill="none" stroke="${p.line}" stroke-width="8"/><rect x="36" y="36" width="${w - 72}" height="${h - 72}" fill="none" stroke="${p.badge}" stroke-width="4"/>`;
    }
    case 'brutal':
      return `<rect width="${w}" height="${h}" fill="${p.bg}"/><rect x="20" y="20" width="${w - 40}" height="${h - 40}" fill="none" stroke="${p.line}" stroke-width="10"/>`;
    case 'stickers':
      return `<rect width="${w}" height="${h}" fill="${p.bg}"/>${star(w - 150, 150, 70, p.line, -12)}${star(110, h - 120, 44, p.badge, 18)}`;
    case 'pullmoche':
      // Snow on cream wool (or the pine night) under a Fair Isle band; the brand line keeps the foot.
      return `<rect width="${w}" height="${h}" fill="${p.bg}"/>${snow(w, h, p.line)}${fairIsle(w, 0)}`;
    case 'nouvelan':
      // A firework over the night's stars, or champagne bubbles over ivory.
      return `<rect width="${w}" height="${h}" fill="${p.bg}"/>${
        p.bg === CARD_STYLES.nouvelan!.dark.bg
          ? `${snow(w, h, '#ffffff')}${firework(w - 190, 190, 120, p.line)}`
          : bubbles(w, h, p.line)
      }`;
    default:
      return `<rect width="${w}" height="${h}" fill="${p.bg}"/><rect width="${w}" height="16" fill="${p.line}"/>`;
  }
}

function boxSvg(
  themeId: string,
  mode: Theme,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  p: Palette,
  radius: number,
): string {
  switch (themeId) {
    case 'brutal':
      // Hard offset shadow, thick border.
      return `<rect x="${x + 14}" y="${y + 14}" width="${w}" height="${h}" rx="${radius}" fill="${p.line}"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${fill}" stroke="${p.line}" stroke-width="6"/>`;
    case 'arcade':
      return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" stroke="${mode === 'dark' ? p.line : p.ink}" stroke-width="6"/>`;
    case 'stickers':
      // A sticker: white outline and a soft shadow.
      return `<rect x="${x + 6}" y="${y + 10}" width="${w}" height="${h}" rx="${radius}" fill="#000" opacity="0.15"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${fill}" stroke="#ffffff" stroke-width="10"/>`;
    case 'tableau':
      return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${fill}" stroke="${p.line}" stroke-width="4" stroke-dasharray="${fill === p.badge ? '0' : '18 10'}"/>`;
    case 'pullmoche': {
      // A knitted patch: the seam stitched just inside the edge.
      const seam = fill === p.panel ? p.line : '#fff8ef';
      return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${fill}"/><rect x="${x + 14}" y="${y + 14}" width="${w - 28}" height="${h - 28}" rx="${Math.max(0, radius - 10)}" fill="none" stroke="${seam}" stroke-width="4" stroke-dasharray="14 10" opacity="0.7"/>`;
    }
    default:
      return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${fill}"/>`;
  }
}

/** Five bâtons, the fifth across: the board's own drawing, in a corner. */
function tally(w: number, p: Palette): string {
  const x = w - 230;
  const y = 70;
  const bars = [0, 1, 2, 3]
    .map((i) => `<line x1="${x + i * 32}" y1="${y}" x2="${x + i * 32 + 6}" y2="${y + 100}"/>`)
    .join('');
  return `<g stroke="${p.line}" stroke-width="9" stroke-linecap="round" opacity="0.5">${bars}<line x1="${x - 20}" y1="${y + 70}" x2="${x + 120}" y2="${y + 30}"/></g>`;
}

function star(cx: number, cy: number, r: number, fill: string, rotate: number): string {
  const points = Array.from({ length: 10 }, (_, i) => {
    const radius = i % 2 ? r * 0.45 : r;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    return `${(cx + radius * Math.cos(a)).toFixed(1)},${(cy + radius * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
  return `<polygon points="${points}" fill="${fill}" stroke="#ffffff" stroke-width="8" stroke-linejoin="round" transform="rotate(${rotate} ${cx} ${cy})"/>`;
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

/** Snowflakes, scattered the same way on every card. */
function snow(w: number, h: number, fill: string): string {
  return Array.from({ length: 36 }, (_, i) => {
    const cx = ((i * 7919) % 997) / 997;
    const cy = ((i * 6271) % 991) / 991;
    const r = 4 + (i % 4) * 2;
    return `<circle cx="${(cx * w).toFixed(0)}" cy="${(80 + cy * (h - 160)).toFixed(0)}" r="${r}" fill="${fill}" opacity="0.14"/>`;
  }).join('');
}

function esc(text: string): string {
  return text.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
}
