import { describe, expect, it } from 'vitest';
import type { Rewind, RewindPeriodInfo } from '@batonator/domain';
import { buildSlides, featuredRewind } from './rewindSlides';

const joke = (quote: string, average: number) => ({
  id: quote,
  quote,
  context: '',
  coAuthors: [],
  author: { id: 's', displayName: 'Sam', avatar: null },
  giver: { id: 'a', displayName: 'Alex', avatar: null },
  jokeDate: '2026-09-01',
  votes: 3,
  average,
  score: average,
});

const base: Rewind = {
  period: {
    key: '2026-09',
    kind: 'month',
    label: 'septembre 2026',
    from: '2026-09-01',
    to: '2026-09-30',
    complete: true,
  },
  member: { id: 's', displayName: 'Sam', avatar: null },
  me: { received: 4, given: 1, selfReported: 1, rank: 1, memberCount: 6 },
  worstJoke: joke('la pire', 1.33),
  divisiveJoke: joke('la clivante', 2.33),
  busiestWeekday: 1,
  busiestHour: 11,
  duo: { member: { id: 'a', displayName: 'Alex', avatar: null }, exchanged: 2 },
  longestStreak: 3,
  ratingsGiven: 1,
  averageGiven: 2,
  archetype: { code: 'recidiviste', title: 'Récidiviste', description: 'Personne n’a fait pire.' },
  team: {
    total: 6,
    podium: [
      { member: { id: 's', displayName: 'Sam', avatar: null }, received: 4 },
      { member: { id: 'a', displayName: 'Alex', avatar: null }, received: 2 },
    ],
    jokeOfPeriod: joke('la blague du mois', 1.33),
    bestJoke: joke('la meilleure du mois', 4.33),
  },
};

describe('buildSlides', () => {
  it('names the month it opens on: « d’octobre », « de septembre »', () => {
    const october = { ...base, period: { ...base.period, label: 'octobre 2026' } };
    expect(buildSlides(october)[0]!.title).toBe('Ton mois d’octobre 2026 en blagues pourries');
    expect(buildSlides(base, false)[0]!.title).toBe(
      'Le mois de septembre 2026 de Sam en blagues pourries',
    );
  });

  it('keeps a monthly Rewind short', () => {
    expect(buildSlides(base).map((s) => s.id)).toEqual([
      'intro',
      'me',
      'signature',
      'archetype',
      'team',
      'team-best',
      'outro',
    ]);
  });

  it('tells the whole story for a year', () => {
    const year = {
      ...base,
      period: { ...base.period, key: '2026', kind: 'year', label: '2026' },
    } as Rewind;
    const slides = buildSlides(year);
    expect(slides.map((s) => s.id)).toEqual([
      'intro',
      'team-total',
      'me',
      'signature',
      'divisive',
      'when',
      'duo',
      'streak',
      'archetype',
      'team',
      'team-best',
      'outro',
    ]);
    expect(slides.find((s) => s.id === 'when')?.title).toBe('Le mardi, vers 11 h');
    expect(slides.find((s) => s.id === 'intro')?.title).toBe('Ton année 2026 en blagues pourries');
  });

  it('writes the numbers in words people read', () => {
    const slides = buildSlides(base);
    const me = slides.find((s) => s.id === 'me')!;
    expect(me.big).toBe('4');
    expect(me.lines).toEqual([
      'bâtons pour toi en septembre 2026',
      '1 bâton donné · 1 auto-dénonciation',
      '1er de l’équipe sur 6',
    ]);
    expect(slides.find((s) => s.id === 'signature')?.quote).toEqual({
      text: 'la pire',
      context: '',
      meta: 'Moyenne 1,3/5 · 3 votes',
    });
    expect(slides.find((s) => s.id === 'team-best')).toMatchObject({
      kicker: 'La meilleure du mois',
      quote: { text: 'la meilleure du mois', meta: 'Sam · moyenne 4,3/5 · 3 votes' },
    });
  });

  it('skips slides without data instead of showing zeros', () => {
    const quiet: Rewind = {
      ...base,
      period: { ...base.period, kind: 'year', key: '2026', label: '2026' },
      me: { received: 0, given: 0, selfReported: 0, rank: 3, memberCount: 6 },
      worstJoke: null,
      divisiveJoke: null,
      busiestWeekday: null,
      busiestHour: null,
      duo: null,
      longestStreak: 0,
      team: { ...base.team, jokeOfPeriod: null, bestJoke: null },
    };
    expect(buildSlides(quiet).map((s) => s.id)).toEqual([
      'intro',
      'team-total',
      'me',
      'archetype',
      'team',
      'outro',
    ]);
  });
  it('tells a colleague’s Rewind with their name, never with « tu »', () => {
    const year = {
      ...base,
      period: { ...base.period, key: '2026', kind: 'year' as const, label: '2026' },
    };
    const slides = buildSlides(year, false);
    const text = slides.map((s) => [s.kicker, s.title, ...s.lines].join(' ')).join(' ');
    expect(slides[0]!.title).toBe('L’année 2026 de Sam en blagues pourries');
    expect(slides.find((s) => s.id === 'me')).toMatchObject({
      kicker: 'Son compteur',
      title: 'Sam a fait fort',
      lines: expect.arrayContaining(['bâtons pour Sam en 2026']),
    });
    expect(slides.find((s) => s.id === 'archetype')!.lines).toEqual([
      'Personne n’a fait pire. Bravo ?',
    ]);
    expect(text).not.toMatch(/(?<!\p{L})(tu|ton|ta|tes|toi)(?!\p{L})/iu);
  });
});

describe('featuredRewind', () => {
  const months: RewindPeriodInfo[] = [
    { ...base.period, key: '2026-10', label: 'octobre 2026', complete: false },
    base.period,
  ];

  it('features last month’s Rewind during the first week of the month', () => {
    expect(featuredRewind(months, '2026-10-06')?.key).toBe('2026-09');
    expect(featuredRewind(months, '2026-10-08')).toBeNull();
    expect(featuredRewind([months[0]!], '2026-10-02')).toBeNull();
  });
});
