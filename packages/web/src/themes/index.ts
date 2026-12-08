import { useEffect, useSyncExternalStore } from 'react';
import { syncThemeColor } from '../colorMode';
import { ordinal, TABLEAU_WORDS, type Words } from './words';

// Themes anyone can pick for themselves, each in light and dark. A theme is a skin over the same
// screens: a CSS file in this folder whose rules apply under html[data-style='<id>'] (and
// [data-theme='dark']), its words, and its assets under public/themes/<id>/ when it has some.
// To add one: the CSS file imported in main.tsx, an entry below. A seasonal theme names its month:
// outside it, nobody can pick it and whoever had it is back on the default one.
export interface ThemeDef {
  id: string;
  label: string;
  /** Logo shown in the top bar: a white logo on the theme's own badge colour. */
  logo?: { src: string; alt: string };
  /** Only what differs from the default words. */
  words?: Partial<Words>;
  /** The only month (1 to 12) when it is offered. index.html applies the same rule before paint. */
  month?: number;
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
    month: 12,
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
];

const DEFAULT = THEMES[0]!;

/** The themes anyone can pick today, in the browser's own calendar. */
export function offeredThemes(): ThemeDef[] {
  const month = new Date().getMonth() + 1;
  return THEMES.filter((t) => t.month === undefined || t.month === month);
}

function offered(id: string | null): ThemeDef {
  return offeredThemes().find((t) => t.id === id) ?? DEFAULT;
}

// index.html applies the stored theme before the first paint, with the same key.
const KEY = 'batonator.style';

function stored(): ThemeDef {
  try {
    return offered(localStorage.getItem(KEY));
  } catch {
    return DEFAULT;
  }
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

export function chooseTheme(id: string) {
  const next = offered(id);
  try {
    localStorage.setItem(KEY, next.id);
  } catch {
    // Storage blocked: the choice lasts until the page reloads.
  }
  current = next;
  listeners.forEach((listener) => listener());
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
