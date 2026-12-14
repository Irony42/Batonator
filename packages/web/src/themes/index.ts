import { useEffect, useSyncExternalStore } from 'react';
import { syncThemeColor } from '../colorMode';
import { inSeason, today, type Season } from '../season';
import { ordinal, TABLEAU_WORDS, type Words } from './words';

// Themes anyone can pick for themselves, each in light and dark. A theme is a skin over the same
// screens: a CSS file in this folder whose rules apply under html[data-style='<id>'] (and
// [data-theme='dark']), its words, and its assets under public/themes/<id>/ when it has some.
// To add one: the CSS file imported in main.tsx, an entry below. A seasonal theme names its window
// of the year: outside it, nobody can pick it and whoever had it gets the theme they had before.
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
  /** Logo shown in the top bar: a white logo on the theme's own badge colour. */
  logo?: { src: string; alt: string };
  /** Only what differs from the default words. */
  words?: Partial<Words>;
}

export const THEMES: readonly ThemeDef[] = [
  { id: 'tableau', label: 'Tableau' },
  {
    id: 'shortways',
    label: 'Shortways',
    logo: { src: '/brands/shortways/logo-blanc.png', alt: 'Shortways' },
  },
  {
    id: 'arcade',
    label: 'Arcade néon',
    words: {
      heroKicker: 'HIGH SCORE',
      packProgress: (inPack, nextPack) =>
        `${inPack}/5 · encore ${5 - inPack} pour le ${ordinal(nextPack)} paquet`,
      packFull: (pack) => `STAGE CLEAR · ${ordinal(pack)} paquet bouclé`,
      heroEmpty: 'Insérez une pièce : personne n’a encore de bâton.',
      rankingTitle: 'Tableau des scores',
      streakTitle: 'Combo',
      streakUnit: (days) => (days > 1 ? 'jours de suite' : 'jour'),
      streakRecord: (days) => `Meilleur combo : ${days} ${days > 1 ? 'jours' : 'jour'}`,
      rewindTitle: 'Replay',
      rewindReady: (period) => `Le replay de ${period} est prêt`,
      rewindIdle: 'Tes mois de blagues pourries, en replay.',
      rewindCta: 'Play',
      recentTitle: 'Derniers coups',
      giveKicker: 'Choisis ton joueur',
      packCompleteTitle: 'STAGE CLEAR',
      packCompleteLine: (name, count) => `${name} boucle un paquet : ${count} bâtons au compteur.`,
      packCompleteClose: 'Continuer',
    },
  },
  {
    id: 'brutal',
    label: 'Néo-brutal',
    words: {
      heroKicker: 'LE ROI DE LA BLAGUE POURRIE',
      packFull: (pack) => `PAQUET N° ${pack} COMPLET. ON BARRE.`,
      rankingTitle: 'LE CLASSEMENT',
      streakTitle: 'SÉRIE EN COURS',
      rewindTitle: 'REWIND',
      rewindCta: 'DÉCOUVRIR',
      recentTitle: 'DERNIERS BÂTONS',
      giveKicker: 'BALANCE TON POTE',
      packCompleteTitle: 'PAQUET COMPLET !',
      packCompleteLine: (name, count) => `${name} passe à ${count} bâtons. On barre, on tamponne.`,
      packCompleteClose: 'OK, BIEN NOTÉ',
    },
  },
  {
    id: 'stickers',
    label: 'Album de stickers',
    words: {
      heroKicker: 'La vedette de l’album',
      packFull: (pack) => `Paquet complet ! Son ${ordinal(pack)}, collé dans l’album.`,
      heroEmpty: 'Album vide : aucun bâton collé. Ça ne va pas durer.',
      rankingTitle: 'L’album de l’équipe',
      streakUnit: (days) => (days > 1 ? 'jours' : 'jour'),
      streakRecord: (days) => `Record de l’album : ${days} ${days > 1 ? 'jours' : 'jour'}`,
      rewindTitle: 'Souvenirs',
      rewindReady: (period) => `Ton album de ${period} est prêt`,
      rewindIdle: 'Tes plus beaux souvenirs pourris, collés en diapos.',
      rewindCta: 'Feuilleter',
      recentTitle: 'Derniers collés',
      giveKicker: 'Colle un bâton',
      packCompleteTitle: 'Paquet complet !',
      packCompleteLine: (name, count) =>
        `${name} vient de coller son ${ordinal(count)} bâton. Validé par le comité.`,
      packCompleteClose: 'Coller dans l’album',
    },
  },
  {
    id: 'pullmoche',
    label: 'Pull moche',
    season: { from: '12-01', to: '12-31' },
    words: {
      heroKicker: 'Le Père Fouettard de la blague',
      packProgress: (inPack, nextPack) => `${inPack}/5 vers son ${ordinal(nextPack)} paquet cadeau`,
      packFull: (pack) => `Paquet cadeau complet ! Son ${ordinal(pack)}, sous le sapin.`,
      heroEmpty: 'Rien sous le sapin : personne n’a encore de bâton. Ça ne va pas durer.',
      rankingTitle: 'La liste des pas sages',
      streakTitle: 'Guirlande en cours',
      streakUnit: (days) => (days > 1 ? 'jours allumés' : 'jour allumé'),
      streakRecord: (days) => `Plus longue guirlande : ${days} ${days > 1 ? 'jours' : 'jour'}`,
      rewindTitle: 'Bêtisier',
      rewindReady: (period) => `Ton bêtisier de ${period} est prêt`,
      rewindIdle: 'Tes plus belles blagues pourries, en bêtisier.',
      rewindCta: 'Ouvrir le paquet',
      recentTitle: 'Tout juste tombés',
      starsTitle: 'Les étoiles du sapin',
      giveKicker: 'Qui passe sur la liste des pas sages ?',
      packCompleteTitle: 'Hotte pleine !',
      packCompleteLine: (name, count) =>
        `${name} remplit sa hotte : ${count} bâtons au compteur. Ho ho ho.`,
      packCompleteClose: 'Ho ho ho',
    },
  },
  {
    id: 'nouvelan',
    label: 'Nouvel an',
    // All January. Dark is « Minuit doré », light is « Champagne ».
    season: { from: '01-01', to: '01-31' },
    welcome: true,
    words: {
      heroKicker: 'Le roi du réveillon',
      packProgress: (inPack, nextPack) => `${inPack}/5 avant son ${ordinal(nextPack)} bouquet`,
      packFull: (pack) => `Bouquet final ! Son ${ordinal(pack)} paquet est complet.`,
      rankingTitle: 'Le palmarès',
      streakTitle: 'Série pétillante',
      streakUnit: (days) => (days > 1 ? 'jours de suite' : 'jour'),
      streakRecord: (days) => `Record : ${days} ${days > 1 ? 'jours' : 'jour'}`,
      rewindTitle: 'Rétro',
      rewindReady: (period) => `Ta rétro de ${period} est prête`,
      rewindIdle: 'Tes blagues pourries, avant de tourner la page.',
      rewindCta: 'Revoir',
      recentTitle: 'Les dernières perles',
      starsTitle: 'Les étoiles du réveillon',
      giveKicker: 'Qui commence l’année en beauté ?',
      packCompleteTitle: 'Bouquet final !',
      packCompleteLine: (name, count) =>
        `${name} sabre le champagne : ${count} bâtons au compteur.`,
      packCompleteClose: 'Santé !',
    },
  },
];

const DEFAULT = THEMES[0]!;
// index.html applies the stored theme before the first paint, with the same keys.
const KEY = 'batonator.style';
/** The theme someone had before choosing a seasonal one: theirs again once the season is over. */
const BEFORE_KEY = 'batonator.style.avant';
/** The year someone saw a seasonal theme's welcome, e.g. batonator.surprise.nouvelan = 2027. */
const seenKey = (theme: ThemeDef) => `batonator.surprise.${theme.id}`;

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage blocked: the choice lasts until the page reloads.
  }
}

export function isAvailable(theme: ThemeDef, date: Date = today()): boolean {
  return !theme.season || inSeason(theme.season, date);
}

/** The themes on offer today: the seasonal ones only in their season. */
export function offeredThemes(date: Date = today()): ThemeDef[] {
  return THEMES.filter((t) => isAvailable(t, date));
}

/** The seasonal theme with a welcome that this reader has not seen yet this year, if any. */
export function pendingWelcome(date: Date = today()): { theme: ThemeDef; year: number } | null {
  const year = date.getFullYear();
  const theme = THEMES.find(
    (t) => t.welcome && isAvailable(t, date) && read(seenKey(t)) !== String(year),
  );
  return theme ? { theme, year } : null;
}

/** The theme chosen in this browser, or the one before it when it is out of season. */
function chosen(date: Date): ThemeDef {
  const valid = (id: string | null) => {
    const theme = THEMES.find((t) => t.id === id);
    return theme && isAvailable(theme, date) ? theme : null;
  };
  return valid(read(KEY)) ?? valid(read(BEFORE_KEY)) ?? DEFAULT;
}

function stored(): ThemeDef {
  const date = today();
  // In season, everyone wears the seasonal theme until its welcome says whether to keep it.
  return pendingWelcome(date)?.theme ?? chosen(date);
}

// One shared value: the picker (footer), the logo (top bar) and the words must change together.
let current: ThemeDef | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function snapshot(): ThemeDef {
  current ??= stored();
  return current;
}

function notify(next: ThemeDef) {
  current = next;
  listeners.forEach((listener) => listener());
}

export function chooseTheme(id: string) {
  const next = offeredThemes().find((t) => t.id === id) ?? DEFAULT;
  const before = chosen(today());
  if (next.season && !before.season) write(BEFORE_KEY, before.id);
  write(KEY, next.id);
  notify(next);
}

/**
 * The reader has seen a seasonal theme's welcome: keep the seasonal theme, or go back to the one
 * they had. Either way the welcome does not come back before next year.
 */
export function closeWelcome(theme: ThemeDef, year: number, keep: boolean) {
  write(seenKey(theme), String(year));
  if (keep) return chooseTheme(theme.id);
  const back = chosen(today());
  if (!back.season) return notify(back);
  // Kept last year: back to the theme from before it.
  chooseTheme(THEMES.find((t) => t.id === read(BEFORE_KEY) && !t.season)?.id ?? DEFAULT.id);
}

export function useTheme(): ThemeDef {
  const theme = useSyncExternalStore(subscribe, snapshot);
  useEffect(() => {
    document.documentElement.dataset.style = theme.id;
    syncThemeColor();
  }, [theme]);
  return theme;
}

export function wordsOf(theme: ThemeDef): Words {
  return { ...TABLEAU_WORDS, ...theme.words };
}

/** The current theme's words, falling back on the default ones. */
export function useWords(): Words {
  return wordsOf(useSyncExternalStore(subscribe, snapshot));
}

/** Tests only: forget the value read from storage. */
export function resetTheme(): void {
  current = null;
}
