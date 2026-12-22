import { describe, expect, it } from 'vitest';
import { packProgress } from '../bento';
import { THEMES, wordsOf } from './index';
import { ofPeriod, ordinal, TABLEAU_WORDS } from './words';

/** Every dictionary: a theme that follows the seasons has four. */
const DICTIONARIES = THEMES.flatMap((theme) =>
  theme.seasons ? Object.values(theme.seasons).map((season) => ({ ...theme, ...season })) : [theme],
);

describe('ordinal', () => {
  it('writes 1er, then 2e, 3e… (#70)', () => {
    expect(ordinal(1)).toBe('1er');
    expect(ordinal(2)).toBe('2e');
    expect(ordinal(3)).toBe('3e');
    expect(ordinal(11)).toBe('11e');
    expect(ordinal(21)).toBe('21e');
  });
});

describe('wordsOf', () => {
  it('lets a theme say a few things its own way and keeps the default for the rest', () => {
    const words = wordsOf({ id: 'test', label: 'Test', words: { streakTitle: 'COMBO' } });
    expect(words.streakTitle).toBe('COMBO');
    expect(words.rankingTitle).toBe(TABLEAU_WORDS.rankingTitle);
    expect(words.packProgress(3, 2)).toBe('3/5 vers son 2e paquet');
    expect(words.packProgress(3, 1)).toBe('3/5 vers son 1er paquet');
  });

  it('says the pack is complete instead of « encore 0 », with « 1er » not « 1e » (#70)', () => {
    for (const theme of DICTIONARIES) {
      const words = wordsOf(theme);
      for (let count = 1; count <= 15; count += 1) {
        const pack = packProgress(count);
        const line = pack.complete
          ? words.packFull(pack.nextPack)
          : words.packProgress(pack.inPack, pack.nextPack);
        expect(line, `${theme.id} at ${count}`).not.toMatch(/encore 0|\b1e\b/);
        expect(words.packCompleteLine('Vincent', count), `${theme.id} at ${count}`).not.toMatch(
          /\b1e\b/,
        );
      }
    }
  });

  it('gives every theme a full dictionary', () => {
    for (const theme of DICTIONARIES) {
      const words = wordsOf(theme);
      for (const key of Object.keys(TABLEAU_WORDS) as (keyof typeof TABLEAU_WORDS)[]) {
        expect(words[key], `${theme.id}.${key}`).toBeTruthy();
      }
    }
  });
});

it.each([
  ['octobre 2026', 'd’octobre 2026'],
  ['août 2026', 'd’août 2026'],
  ['novembre 2026', 'de novembre 2026'],
  ['2026', 'de 2026'],
])('says « %s » as « %s »', (label, said) => {
  expect(ofPeriod(label)).toBe(said);
});
