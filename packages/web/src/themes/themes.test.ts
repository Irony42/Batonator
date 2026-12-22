import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act, cleanup, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import indexHtml from '../../index.html?raw';
import { SEASON_NAMES, type SeasonName } from '../season';
import { dressed, resetTheme, THEMES, useTheme } from './index';
import type { ThemeDef } from './types';

// A theme lives in its folder, but a few places must follow it: these tests say which one was
// forgotten.

const folders = Object.keys(import.meta.glob('./*/index.ts')).map((path) => path.split('/')[1]!);
/** Read from the disk: Vitest empties the CSS it imports. */
function css(path: string): string {
  const file = join(import.meta.dirname, path);
  return existsSync(file) ? readFileSync(file, 'utf8') : '';
}

it('lists every theme folder', () => {
  expect(THEMES.map((t) => t.id).sort()).toEqual(folders.sort());
});

describe('the colours of the Rewind card', () => {
  /** Lower case, and #abc written #aabbcc. */
  const normal = (value: string) =>
    value
      .trim()
      .toLowerCase()
      .replace(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/, '#$1$1$2$2$3$3');

  /** The custom properties set under exactly this selector. */
  function tokensUnder(source: string, selector: string): Record<string, string> {
    const tokens: Record<string, string> = {};
    for (const [, selectors, body] of source
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (!selectors!.split(',').some((s) => s.trim() === selector)) continue;
      for (const [, name, value] of body!.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
        tokens[name!] = normal(value!);
      }
    }
    return tokens;
  }

  /** With a season, the tokens of a theme that follows them (Saison). */
  function tokensOf(id: string, mode: 'light' | 'dark', season?: SeasonName) {
    const base = css('../styles/tokens.css');
    const own = css(`${id}/theme.css`);
    const dark = mode === 'dark';
    const inSeason = `:root[data-style='${id}'][data-season='${season}']`;
    return {
      ...tokensUnder(base, ':root'),
      ...(dark && tokensUnder(base, ":root[data-theme='dark']")),
      ...tokensUnder(own, `:root[data-style='${id}']`),
      ...(dark && tokensUnder(own, `:root[data-style='${id}'][data-theme='dark']`)),
      ...(season && tokensUnder(own, inSeason)),
      ...(season && dark && tokensUnder(own, `${inSeason}[data-theme='dark']`)),
    };
  }

  // Gradients or see-through tiles in the CSS: the card flattens them.
  const FLATTENED = ['nouvelan dark panel', 'nouvelan dark badge'];

  const cards = THEMES.flatMap((theme): [string, ThemeDef, SeasonName?][] =>
    theme.seasons
      ? SEASON_NAMES.map((season) => [
          `${theme.label} (${season})`,
          { ...theme, ...theme.seasons![season] },
          season,
        ])
      : [[theme.label, theme]],
  );
  for (const [label, theme, season] of cards) {
    for (const mode of ['light', 'dark'] as const) {
      it(`are tokens of the ${label} theme, ${mode}`, () => {
        const tokens = tokensOf(theme.id, mode, season);
        const palette = theme.card[mode];
        expect(normal(palette.ink), 'ink is --ink').toBe(tokens['--ink']);
        expect(normal(palette.soft), 'soft is --ink-soft').toBe(tokens['--ink-soft']);
        const colours = Object.values(tokens);
        const strangers = Object.entries(palette)
          .filter(([key]) => !FLATTENED.includes(`${theme.id} ${mode} ${key}`))
          .filter(([, colour]) => !colours.includes(normal(colour)));
        expect(strangers).toEqual([]);
      });
    }
  }
});

it('changes its words, card and tag with the season in the Saison theme', () => {
  const saison = THEMES.find((t) => t.id === 'saison')!;
  expect(dressed(saison, new Date(2026, 5, 20))).toMatchObject(saison.seasons!.printemps);
  expect(dressed(saison, new Date(2026, 5, 21))).toMatchObject(saison.seasons!.ete);
});

it('turns the season in a tab left open', () => {
  localStorage.clear();
  localStorage.setItem('batonator.style', 'saison');
  vi.setSystemTime(new Date(2026, 11, 20, 18));
  resetTheme();
  const { result } = renderHook(() => useTheme());
  expect(result.current.tag).toBe('Automne');

  vi.setSystemTime(new Date(2026, 11, 21, 9));
  act(() => void document.dispatchEvent(new Event('visibilitychange')));
  expect(result.current.tag).toBe('Hiver');
  expect(document.documentElement.dataset.season).toBe('hiver');
});

describe('index.html, before the first paint', () => {
  const script = /<script>([\s\S]*?)<\/script>/.exec(indexHtml)![1]!;

  /** The theme index.html sets; no attribute is the default theme. */
  function firstPaint(): string {
    delete document.documentElement.dataset.style;
    new Function(script)();
    return document.documentElement.dataset.style ?? THEMES[0]!.id;
  }

  /** The theme the app then shows. */
  function inApp(): string {
    resetTheme();
    const { result } = renderHook(() => useTheme());
    const { id } = result.current;
    cleanup();
    return id;
  }

  function store(values: Record<string, string | null>) {
    localStorage.clear();
    localStorage.setItem('batonator.theme', 'light');
    for (const [key, value] of Object.entries(values)) {
      if (value !== null) localStorage.setItem(key, value);
    }
  }

  // The first and last day of each month, and around the 20th: where a season may start or end.
  const days = Array.from({ length: 12 }, (_, month) => [
    new Date(2027, month, 1, 0, 30),
    new Date(2027, month, 19, 12),
    new Date(2027, month, 20, 12),
    new Date(2027, month, 21, 12),
    new Date(2027, month, 22, 12),
    new Date(2027, month + 1, 0, 23, 30),
  ]).flat();

  it('knows the season like the app, all year round', () => {
    for (const day of days) {
      vi.setSystemTime(day);
      store({});
      firstPaint();
      const painted = document.documentElement.dataset.season;
      inApp();
      expect(painted, day.toDateString()).toBe(document.documentElement.dataset.season);
    }
  });

  for (const style of [null, ...THEMES.map((t) => t.id)]) {
    it(`picks the app's own theme all year round, ${style ?? 'nothing'} chosen`, () => {
      for (const day of days) {
        vi.setSystemTime(day);
        // The theme from before is only stored along with a seasonal one.
        for (const before of style ? [null, 'arcade'] : [null]) {
          for (const seen of [null, '2026', '2027']) {
            store({
              'batonator.style': style,
              'batonator.style.avant': before,
              'batonator.surprise.nouvelan': seen,
            });
            const painted = firstPaint();
            expect(painted, `${day.toDateString()}, before ${before}, seen ${seen}`).toBe(inApp());
          }
        }
      }
    });
  }

  it('previews the New Year like the app', () => {
    window.history.replaceState(null, '', '/?apercu=nouvel-an');
    try {
      store({ 'batonator.style': 'arcade' });
      expect(firstPaint()).toBe('nouvelan');
      expect(inApp()).toBe('nouvelan');
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });

  it.each(SEASON_NAMES)('previews the Saison theme in %s like the app', (season) => {
    window.history.replaceState(null, '', `/?apercu=${season}`);
    try {
      store({ 'batonator.style': 'arcade' });
      expect(firstPaint()).toBe('saison');
      expect(document.documentElement.dataset.season).toBe(season);
      expect(inApp()).toBe('saison');
      expect(document.documentElement.dataset.season).toBe(season);
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });
});
