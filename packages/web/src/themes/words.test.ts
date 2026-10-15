import { describe, expect, it } from 'vitest';
import { THEMES, wordsOf } from './index';
import { TABLEAU_WORDS } from './words';

describe('wordsOf', () => {
  it('lets a theme say a few things its own way and keeps the default for the rest', () => {
    const words = wordsOf({ id: 'test', label: 'Test', words: { streakTitle: 'COMBO' } });
    expect(words.streakTitle).toBe('COMBO');
    expect(words.rankingTitle).toBe(TABLEAU_WORDS.rankingTitle);
    expect(words.packProgress(3, 2)).toBe('3/5 vers son 2e paquet');
  });

  it('gives every theme a full dictionary', () => {
    for (const theme of THEMES) {
      const words = wordsOf(theme);
      for (const key of Object.keys(TABLEAU_WORDS) as (keyof typeof TABLEAU_WORDS)[]) {
        expect(words[key], `${theme.id}.${key}`).toBeTruthy();
      }
    }
  });
});
