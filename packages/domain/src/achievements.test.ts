import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENTS,
  memberAchievements,
  teamAchievements,
  unlockedAchievements,
} from './achievements.ts';
import {
  changeShowcase,
  giveBaton,
  giveStar,
  hideJoke,
  joinMember,
  rateJoke,
  undoBaton,
} from './commands.ts';
import type { BatonGiven, MemberJoined, Rating } from './events.ts';
import { DAY } from './rules.ts';
import { harness } from './testing.ts';

const TEAM = ['Alex', 'Sam', 'Camille', 'Noé', 'Lou', 'Jo', 'Max'];

function setup(start?: Date) {
  const h = harness(start);
  const ids: Record<string, string> = {};
  for (const displayName of TEAM) {
    const [e] = h.run(joinMember(h.state, { displayName }, h.ctx));
    ids[displayName] = (e as MemberJoined).data.memberId;
  }
  const id = (name: string) => ids[name]!;
  const give = (
    giver: string,
    target: string,
    quote = 'Une blague',
    extra: { jokeDate?: string; witnesses?: string[]; secret?: boolean } = {},
  ) => {
    const input = { ...extra, targetId: id(target), quote, witnesses: extra.witnesses?.map(id) };
    const [e] = h.run(giveBaton(h.state, id(giver), input, h.ctx));
    return (e as BatonGiven).data.batonId;
  };
  const rate = (rater: string, batonId: string, value: Rating) =>
    h.run(rateJoke(h.state, id(rater), batonId, value, h.ctx));
  const badges = (name: string, now = h.ctx.now) => memberAchievements(h.state, id(name), now)!;
  const badge = (name: string, badgeId: string, now = h.ctx.now) =>
    badges(name, now).achievements.find((a) => a.id === badgeId)!;
  const tier = (name: string, badgeId: string, now = h.ctx.now) => badge(name, badgeId, now).tier;
  return { ...h, id, give, rate, badges, badge, tier };
}

describe('the catalogue', () => {
  it('has unique ids, increasing goals and five names for five levels', () => {
    expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
    for (const a of ACHIEVEMENTS) {
      expect([...a.goals].sort((x, y) => x - y)).toEqual(a.goals);
      if (a.goals.length > 1) expect(a.goals).toHaveLength(5);
    }
  });
});

describe('récidive', () => {
  it('counts the bâtons from others in levels, never the self-reported ones', () => {
    const s = setup();
    s.give('Sam', 'Sam');
    expect(s.tier('Sam', 'bucheron')).toBe(0);
    s.ctx.advance(DAY);
    for (const giver of ['Alex', 'Camille', 'Noé']) s.give(giver, 'Sam');
    s.ctx.advance(DAY);
    for (const giver of ['Lou', 'Jo']) s.give(giver, 'Sam');
    expect(s.badge('Sam', 'bucheron')).toMatchObject({
      tier: 2,
      tierName: 'Fagot',
      progress: { current: 5, goal: 20 },
    });
    expect(s.tier('Sam', 'hattrick')).toBe(1);
  });

  it('takes a badge back with the bâton that gave it', () => {
    const s = setup();
    const batonId = s.give('Alex', 'Sam');
    expect(s.tier('Sam', 'bucheron')).toBe(1);
    s.run(undoBaton(s.state, s.id('Alex'), batonId, s.ctx));
    expect(s.tier('Sam', 'bucheron')).toBe(0);
    expect(s.tier('Alex', 'tremble')).toBe(1);
  });

  it('keeps the streak over a weekend without bâtons', () => {
    // T0 is Tuesday 6 October: Thursday, Friday, then Monday.
    const s = setup();
    s.give('Alex', 'Sam', 'Une blague', { jokeDate: '2026-10-01' });
    s.give('Camille', 'Sam', 'Une blague', { jokeDate: '2026-10-02' });
    s.give('Noé', 'Sam', 'Une blague', { jokeDate: '2026-10-05' });
    expect(s.tier('Sam', 'feu')).toBe(1);
    expect(s.tier('Sam', 'heuresup')).toBe(0);
  });

  it('welcomes back someone silent for 30 days', () => {
    const s = setup(new Date('2026-09-01T09:00:00.000Z'));
    s.give('Alex', 'Sam');
    s.ctx.advance(29 * DAY);
    s.give('Alex', 'Sam');
    expect(s.tier('Sam', 'retour')).toBe(0);
    s.ctx.advance(30 * DAY);
    s.give('Alex', 'Sam');
    expect(s.tier('Sam', 'retour')).toBe(1);
  });
});

describe('notes and months', () => {
  /** In September: a joke everyone finds awful (Sam), one everyone finds funny (Max). */
  function september() {
    const s = setup(new Date('2026-09-15T09:00:00.000Z'));
    const awful = s.give('Alex', 'Sam', 'Toc toc');
    const funny = s.give('Alex', 'Max', 'Une vraie bonne');
    for (const rater of ['Camille', 'Noé', 'Lou', 'Jo']) {
      s.rate(rater, awful, 1);
      s.rate(rater, funny, 5);
    }
    return s;
  }

  it('reads the ratings on the new scale: 1 is the worst joke', () => {
    const s = september();
    for (const id of ['encadre', 'unanime', 'pantheon']) expect(s.tier('Sam', id)).toBe(1);
    expect(s.tier('Sam', 'drole')).toBe(0);
    expect(s.tier('Max', 'drole')).toBe(1);
    expect(s.tier('Max', 'encadre')).toBe(0);
    expect(s.tier('Camille', 'degaine')).toBe(1);
  });

  it('crowns the month only once it is over', () => {
    const s = september();
    const during = new Date('2026-09-30T20:00:00.000Z');
    const after = new Date('2026-10-01T08:00:00.000Z');
    expect(s.tier('Sam', 'palme', during)).toBe(0);
    expect(s.tier('Sam', 'palme', after)).toBe(1);
    expect(s.tier('Max', 'genie', after)).toBe(1);
    expect(s.tier('Max', 'palme', after)).toBe(0);
    // One bâton each: both lead September.
    expect(s.tier('Sam', 'maire', after)).toBe(1);
    expect(s.tier('Max', 'maire', after)).toBe(1);
  });

  it('spots a split jury, a weathervane and an archaeologist', () => {
    const s = setup();
    const joke = s.give('Alex', 'Sam');
    s.rate('Camille', joke, 1);
    s.rate('Noé', joke, 5);
    expect(s.tier('Sam', 'clivant')).toBe(1);
    for (const value of [2, 3, 4] as const) s.rate('Camille', joke, value);
    expect(s.badge('Camille', 'girouette').progress).toEqual({ current: 3, goal: 10 });
    s.ctx.advance(29 * DAY + 3_600_000);
    s.rate('Lou', joke, 2);
    expect(s.tier('Lou', 'archeo')).toBe(1);
    expect(s.tier('Lou', 'degaine')).toBe(0);
  });

  it('knows the harsh judges and the soft hearts', () => {
    const s = setup();
    const jokes: string[] = [];
    for (let day = 0; day < 3; day += 1) {
      for (const giver of ['Alex', 'Camille', 'Noé']) {
        for (const target of ['Lou', 'Jo', 'Max']) jokes.push(s.give(giver, target));
      }
      s.ctx.advance(DAY);
    }
    for (const joke of jokes.slice(0, 19)) s.rate('Sam', joke, 1);
    expect(s.tier('Sam', 'implacable')).toBe(0);
    s.rate('Sam', jokes[19]!, 2);
    for (const joke of jokes.slice(0, 20)) s.rate('Alex', joke, 5);
    expect(s.tier('Sam', 'implacable')).toBe(1);
    expect(s.tier('Alex', 'artichaut')).toBe(1);
    expect(s.tier('Alex', 'implacable')).toBe(0);
  });
});

describe('greffe, aveux, étoiles', () => {
  it('counts what one gives, witnesses and confesses', () => {
    const s = setup();
    const witness = (target: string) => (target === 'Sam' ? ['Camille'] : ['Sam']);
    for (const target of ['Sam', 'Camille', 'Noé'])
      s.give('Alex', target, 'Une blague', { witnesses: witness(target) });
    s.ctx.advance(DAY);
    for (const target of ['Lou', 'Jo', 'Max'])
      s.give('Alex', target, 'Une blague', { witnesses: witness(target) });
    expect(s.tier('Alex', 'tournee')).toBe(1);
    expect(s.badge('Alex', 'greffier')).toMatchObject({
      tier: 1,
      progress: { current: 6, goal: 10 },
    });
    expect(s.tier('Sam', 'temoin')).toBe(1);
    s.ctx.advance(DAY);
    s.give('Jo', 'Alex', 'Retour à l’envoyeur', {
      witnesses: ['Sam', 'Camille', 'Noé', 'Lou', 'Max'],
    });
    s.give('Alex', 'Jo');
    expect(s.tier('Alex', 'comble')).toBe(1);
    expect(s.tier('Jo', 'boomerang')).toBe(1);
    expect(s.tier('Alex', 'boomerang')).toBe(1);
    s.give('Sam', 'Sam');
    expect(s.tier('Sam', 'honnete')).toBe(1);
    expect(s.badge('Sam', 'confession').progress).toEqual({ current: 1, goal: 10 });
  });

  it('reads hours in Paris: Monday morning, late night, Friday release', () => {
    // Monday 5 October, 9:30 in Paris.
    const s = setup(new Date('2026-10-05T07:30:00.000Z'));
    s.give('Alex', 'Sam');
    s.give('Sam', 'Sam');
    expect(s.tier('Sam', 'lundi')).toBe(1);
    expect(s.tier('Sam', 'preventif')).toBe(0);
    s.ctx.advance(10 * 3_600_000); // 19:30 in Paris
    s.give('Alex', 'Max');
    expect(s.tier('Max', 'metro')).toBe(1);
    // Friday 9 October, 16:30 in Paris, and a bâton the same day.
    s.ctx.advance(4 * DAY - 3 * 3_600_000);
    s.run(giveStar(s.state, s.id('Alex'), { targetId: s.id('Jo'), reason: 'Prod en feu' }, s.ctx));
    expect(s.tier('Jo', 'prodvendredi')).toBe(1);
    expect(s.tier('Jo', 'filante')).toBe(1);
    expect(s.tier('Jo', 'chelem')).toBe(0);
    s.give('Alex', 'Jo');
    expect(s.tier('Jo', 'chelem')).toBe(1);
  });
});

describe('the joke itself', () => {
  it('reads the text of public jokes only', () => {
    const s = setup();
    s.give('Alex', 'Sam', 'Toc toc ! Qui est là ? Le cache.');
    s.give('Alex', 'Sam', 'Monsieur et Madame Térieur ont deux fils : Alain et Alex.');
    s.give('Camille', 'Max', 'Un octet entre dans un bar.');
    const secret = s.give('Alex', 'Jo', 'Toc toc', { secret: true });
    expect(s.tier('Sam', 'toctoc')).toBe(1);
    expect(s.tier('Jo', 'toctoc')).toBe(0);
    expect(s.state.batons.get(secret)!.hidden).toBe(true);
    // « deux fils » is not « un fils »: the badge waits for the classic.
    expect(s.tier('Sam', 'monsieur')).toBe(0);
    expect(s.badge('Max', 'bar').tier).toBe(0);
    expect(s.badge('Sam', 'fullstack').progress).toEqual({ current: 1, goal: 3 });
  });

  it('keeps a secret badge a riddle until someone finds it', () => {
    const s = setup();
    expect(s.badge('Sam', 'toctoc')).toMatchObject({
      name: null,
      description: null,
      hint: 'Qui est là ?',
      secret: true,
    });
    s.give('Alex', 'Max', 'Toc toc. Qui est là ? Personne.');
    expect(s.badge('Sam', 'toctoc')).toMatchObject({ name: 'Toc toc', description: null });
    expect(s.badge('Max', 'toctoc')).toMatchObject({
      name: 'Toc toc',
      description: 'Une blague qui commence par « Toc toc ».',
      hint: null,
      holders: 1,
    });
  });

  it('never reveals the text of a hidden joke through a badge', () => {
    const s = setup();
    const joke = s.give('Alex', 'Sam', 'Toc toc. Qui est là ?');
    s.run(hideJoke(s.state, s.id('Sam'), joke, s.ctx));
    expect(s.tier('Sam', 'toctoc')).toBe(0);
  });
});

describe('showcase and collection', () => {
  function collector() {
    const s = setup();
    s.give('Alex', 'Sam', 'Toc toc. Qui est là ? Le serveur.');
    s.give('Camille', 'Sam', 'Une blague', { witnesses: ['Alex'] });
    s.give('Sam', 'Sam');
    return s;
  }

  it('shows the rarest badges until the member chooses', () => {
    const s = collector();
    const mine = s.badges('Sam');
    expect(mine.showcaseChosen).toBe(false);
    expect(mine.showcase[0]).toBe('toctoc');
    expect(mine.showcase).toHaveLength(3);
    expect(mine.title).toBeNull();
  });

  it('records a choice among unlocked badges only', () => {
    const s = collector();
    const choose = (pinned: string[], title: string | null) =>
      changeShowcase(s.state, s.id('Sam'), { pinned, title }, s.ctx);
    expect(choose(['bucheron', 'honnete', 'toctoc', 'feu'], null)).toMatchObject({
      ok: false,
      error: { code: 'VALIDATION' },
    });
    expect(choose(['nope'], null)).toMatchObject({ ok: false, error: { code: 'VALIDATION' } });
    expect(choose(['palme'], null)).toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } });
    expect(choose([], 'palme')).toMatchObject({ ok: false, error: { code: 'FORBIDDEN' } });

    s.run(choose(['honnete', 'honnete', 'bucheron'], 'bucheron'));
    expect(s.badges('Sam')).toMatchObject({
      showcase: ['honnete', 'bucheron'],
      showcaseChosen: true,
      title: { id: 'bucheron', text: 'Bûcheron' },
    });
    expect(choose(['honnete', 'bucheron'], 'bucheron')).toEqual({ ok: true, value: [] });
    const row = teamAchievements(s.state, s.ctx.now).find((r) => r.member.id === s.id('Sam'))!;
    expect(row).toMatchObject({ title: 'Bûcheron', rarest: { id: 'toctoc' } });
  });

  it('counts the badges themselves', () => {
    const s = collector();
    const unlocked = unlockedAchievements(s.state, s.id('Sam'), s.ctx.now);
    expect(unlocked.size).toBe(s.badges('Sam').unlocked);
    expect(s.badge('Sam', 'collection').progress).toEqual({
      current: unlocked.size,
      goal: 5,
    });
  });
});
