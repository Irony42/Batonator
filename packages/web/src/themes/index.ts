import { useEffect, useSyncExternalStore } from 'react';
import { syncThemeColor } from '../colorMode';
import { inSeason, previewedSeason, seasonOf, today } from '../season';
import { tableau } from './tableau';
import { shortways } from './shortways';
import { arcade } from './arcade';
import { brutal } from './brutal';
import { stickers } from './stickers';
import { saison } from './saison';
import { pullmoche } from './pullmoche';
import { nouvelan } from './nouvelan';
import type { ThemeDef } from './types';
import { TABLEAU_WORDS, type Words } from './words';

export type { ThemeDef } from './types';

// Themes anyone can pick for themselves, each in light and dark. A theme is a skin over the same
// screens, whole in its folder: its CSS, its words, its season, its Rewind card. To add one: the
// folder, an entry below, its label in e2e/fixtures.ts. A seasonal theme also goes in index.html,
// which picks the theme before the first paint. The tests fail on a missing step.
export const THEMES: readonly ThemeDef[] = [
  tableau,
  shortways,
  arcade,
  brutal,
  stickers,
  saison,
  pullmoche,
  nouvelan,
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

/** A theme as worn on that day: one that follows the seasons takes the words and card of its own. */
export function dressed(theme: ThemeDef, date: Date = today()): ThemeDef {
  return theme.seasons ? { ...theme, ...theme.seasons[seasonOf(date)] } : theme;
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
  // ?apercu=automne: the Saison theme in autumn, whatever the reader's own.
  if (previewedSeason()) return saison;
  // In season, everyone wears the seasonal theme until its welcome says whether to keep it.
  return pendingWelcome(date)?.theme ?? chosen(date);
}

// One shared value: the picker (footer), the logo (top bar) and the words must change together.
let current: ThemeDef | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  if (listeners.size === 0) document.addEventListener('visibilitychange', turn);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) document.removeEventListener('visibilitychange', turn);
  };
}

function snapshot(): ThemeDef {
  current ??= dressed(stored());
  return current;
}

function notify(next: ThemeDef) {
  current = dressed(next);
  listeners.forEach((listener) => listener());
}

/** A tab left open from one season to the next changes when the reader comes back to it. */
function turn() {
  if (current?.seasons && document.documentElement.dataset.season !== seasonOf(today())) {
    notify(current);
  }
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
    document.documentElement.dataset.season = seasonOf(today());
    syncThemeColor();
  }, [theme]);
  return theme;
}

export function wordsOf(theme: Omit<ThemeDef, 'card'>): Words {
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
