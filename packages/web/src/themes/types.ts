import type { Theme } from '../colorMode';
import type { Scenery } from '../components/scenery/stage';
import type { Season, SeasonName } from '../season';
import type { Words } from './words';

export interface ThemeDef {
  id: string;
  label: string;
  /**
   * Only on offer in this window of the year; out of season, whoever chose it gets the theme they
   * had before. index.html applies the same rule before the first paint.
   */
  season?: Season;
  /**
   * In season, everyone's theme until they have seen its welcome (NewYearSurprise) and said
   * whether to keep it.
   */
  welcome?: boolean;
  /**
   * On offer all year, but dressed for each season: what it changes then. Its CSS follows
   * `data-season` on <html>.
   */
  seasons?: Record<SeasonName, Pick<ThemeDef, 'words' | 'card' | 'tag'>>;
  /** A word next to the logo: the season's name. */
  tag?: string;
  /** Logo in the top bar and on the card: a white one, on the theme's own badge colour. */
  logo?: { src: string; alt: string; badge: string };
  /** Only what differs from the default words. */
  words?: Partial<Words>;
  /** What it paints behind the page, and its opening (components/scenery). */
  scenery?: Scenery;
  /** Its Rewind card. */
  card: CardStyle;
}

/** How a theme draws the Rewind share card (shareCard.ts). */
export interface CardStyle {
  display: CardFont;
  title: CardFont;
  body: CardFont;
  bodyBold: CardFont;
  radius: number;
  /**
   * The tokens of the theme's CSS, copied: the CSS variables live on :root, so a card in another
   * theme than the page's cannot read them. themes.test.ts checks they still match.
   */
  light: CardPalette;
  dark: CardPalette;
  /** The whole card's background and frame, as SVG. */
  background: (w: number, h: number, p: CardPalette, mode: Theme) => string;
  /** One block of the card, as SVG. A plain rounded rectangle by default. */
  box?: (box: CardBox, p: CardPalette, mode: Theme) => string;
}

export interface CardFont {
  family: string;
  weight: number;
  /** Average glyph width in em, to fit a line without measuring it. Errs on the wide side. */
  width: number;
  /** The woff2 file, inlined in the card (shareCardImage.ts). */
  url: string;
}

export interface CardPalette {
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

export interface CardBox {
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
  radius: number;
}
