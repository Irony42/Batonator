// The Rewind share card as an SVG string, in every theme, light or dark. Pure: the fonts and the
// logo come in as CSS and a data URL (shareCardImage.ts loads them and turns the SVG into a PNG).
// It only reads a RewindCard, which names nobody but the member who shares it.
import type { RewindCard } from '@batonator/domain';
import type { Theme } from './colorMode';
import { ofName, plural } from './format';
import { dressed, THEMES, wordsOf, type ThemeDef } from './themes';
import type { CardBox, CardFont } from './themes/types';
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
  /** The theme's logo as a data URL, when it has one. */
  logo?: string;
}

/** The fonts a card in this theme uses, to inline them. */
export function cardFonts(themeId: string): CardFont[] {
  const style = cardTheme(themeId).card;
  const all = [style.display, style.title, style.body, style.bodyBold];
  return all.filter(
    (f, i) => all.findIndex((g) => g.family === f.family && g.weight === f.weight) === i,
  );
}

/** The theme a card is drawn in, dressed for the season; the default one for an id nobody knows. */
export function cardTheme(themeId: string): ThemeDef {
  return dressed(THEMES.find((t) => t.id === themeId) ?? THEMES[0]!);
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
  const theme = cardTheme(options.themeId);
  const style = theme.card;
  const p = style[options.mode];
  const { width, height } = CARD_FORMATS[options.format];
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
    font: CardFont,
    size: number,
    fill: string,
    attrs = '',
  ) =>
    `<text x="${x}" y="${y}" font-family="${esc(`'${font.family}'`)}" font-weight="${font.weight}" font-size="${size}" fill="${fill}"${attrs}>${esc(text)}</text>`;
  const fitted = (text: string, font: CardFont, max: number, maxWidth: number) =>
    Math.min(max, Math.floor(maxWidth / (Math.max(1, [...text].length) * font.width)));

  const parts: string[] = [];
  const drawBox = style.box ?? plainBox;
  const box = (x: number, y: number, w: number, h: number, fill: string) =>
    parts.push(drawBox({ x, y, w, h, fill, radius: style.radius }, p, options.mode));

  // Background and the theme's frame.
  parts.push(style.background(width, height, p, options.mode));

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

  if (theme.logo && options.logo) {
    // White logo on its own badge colour, as in the top bar.
    const size = story ? 120 : 96;
    const x = width - m - size;
    const ly = story ? 70 : 40;
    parts.push(
      `<rect x="${x}" y="${ly}" width="${size}" height="${size}" rx="${style.radius}" fill="${theme.logo.badge}"/>`,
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

function plainBox({ x, y, w, h, fill, radius }: CardBox): string {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${fill}"/>`;
}

function esc(text: string): string {
  return text.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
}
