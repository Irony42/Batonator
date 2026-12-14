import { describe, expect, it } from 'vitest';
import { rewindCard, type Rewind } from '@batonator/domain';
import {
  CARD_FORMATS,
  CARD_STYLES,
  cardFileName,
  cardFonts,
  cardSvg,
  type CardFormat,
} from './shareCard';
import { THEMES } from './themes';

const colleague = (displayName: string) => ({ id: displayName, displayName, avatar: null });
const joke = (quote: string) => ({
  id: quote,
  quote,
  context: '',
  coAuthors: [],
  author: colleague('Sam'),
  giver: colleague('Camille Rivière'),
  jokeDate: '2026-09-01',
  votes: 3,
  average: 4,
  score: 4,
});

// Every field that may name a colleague does: the duo, the podium, the jokes' givers.
const rewind: Rewind = {
  period: {
    key: '2026',
    kind: 'year',
    label: '2026',
    from: '2026-01-01',
    to: '2026-12-31',
    complete: true,
  },
  member: colleague('Sam'),
  me: { received: 42, given: 3, selfReported: 1, rank: 2, memberCount: 9 },
  worstJoke: joke('Noé Martin entre dans un bar'),
  divisiveJoke: joke('la clivante'),
  busiestWeekday: 1,
  busiestHour: 11,
  duo: { member: colleague('Lou Dupont'), exchanged: 7 },
  longestStreak: 4,
  ratingsGiven: 12,
  averageGiven: 3.5,
  archetype: { code: 'eclair', title: 'Éclair de stand-up', description: 'Plusieurs blagues.' },
  team: {
    total: 120,
    podium: [
      { member: colleague('Max Durand'), received: 50 },
      { member: colleague('Sam'), received: 42 },
    ],
    jokeOfPeriod: joke('la blague de l’année'),
    bestJoke: joke('la meilleure de l’année'),
  },
};
const COLLEAGUES = ['Camille', 'Noé', 'Lou', 'Max', 'bar'];

/** The text drawn on the card, without the markup. */
const textOf = (svg: string) =>
  [...svg.matchAll(/<(text|title)[^>]*>([^<]*)<\/\1>/g)].map((m) => m[2]).join(' | ');

describe('cardSvg', () => {
  const card = rewindCard(rewind);
  const words: Record<string, string> = {
    tableau: 'REWIND 2026',
    shortways: 'REWIND 2026',
    arcade: 'REPLAY 2026',
    brutal: 'REWIND 2026',
    stickers: 'SOUVENIRS 2026',
    pullmoche: 'BÊTISIER 2026',
    nouvelan: 'RÉTRO 2026',
  };

  for (const theme of THEMES) {
    for (const mode of ['light', 'dark'] as const) {
      for (const format of Object.keys(CARD_FORMATS) as CardFormat[]) {
        it(`draws the ${format} card in ${theme.label}, ${mode}`, () => {
          const svg = cardSvg(card, { themeId: theme.id, mode, format });
          const { width, height } = CARD_FORMATS[format];
          expect(svg).toMatch(new RegExp(`^<svg [^>]*width="${width}" height="${height}"`));
          const text = textOf(svg);
          for (const shown of [
            words[theme.id]!,
            'Sam',
            '42',
            'bâtons reçus',
            '2e sur 9',
            '4 jours',
          ]) {
            expect(text).toContain(shown);
          }
          expect(text).toContain('Éclair de stand-up');
          expect(text).toContain('Plusieurs blagues pourries le même jour. Quel débit.');
          for (const name of COLLEAGUES) expect(svg).not.toContain(name);
          // The theme's own colours and fonts.
          expect(svg).toContain(CARD_STYLES[theme.id]![mode].bg);
          for (const font of cardFonts(theme.id)) expect(svg).toContain(font.family);
        });
      }
    }
  }

  it('marks a period still running', () => {
    const running = rewindCard({ ...rewind, period: { ...rewind.period, complete: false } });
    const svg = cardSvg(running, { themeId: 'tableau', mode: 'light', format: 'square' });
    expect(textOf(svg)).toContain('REWIND 2026 · EN COURS');
  });

  it('escapes the name, which anyone may choose', () => {
    const odd = rewindCard({ ...rewind, member: colleague('<Zoé & "Co">') });
    const svg = cardSvg(odd, { themeId: 'brutal', mode: 'dark', format: 'story' });
    expect(svg).toContain('&lt;Zoé &amp; &quot;Co&quot;&gt;');
    expect(svg).not.toContain('<Zoé');
  });

  it('inlines the fonts and the Shortways logo it is given', () => {
    const svg = cardSvg(card, {
      themeId: 'shortways',
      mode: 'light',
      format: 'story',
      fontCss: '@font-face{font-family:Metropolis}',
      logo: 'data:image/png;base64,AAAA',
    });
    expect(svg).toContain('<style>@font-face{font-family:Metropolis}</style>');
    expect(svg).toContain('href="data:image/png;base64,AAAA"');
  });

  it('names the file after the period and the format', () => {
    expect(cardFileName(card, 'square')).toBe('batonator-rewind-2026-square.png');
  });
});
