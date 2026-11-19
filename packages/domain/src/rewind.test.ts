import { describe, expect, it } from 'vitest';
import { giveBaton, joinMember, rateJoke, undoBaton } from './commands.ts';
import type { BatonGiven, MemberJoined, Rating } from './events.ts';
import { availableRewinds, parseRewindKey, rewind } from './rewind.ts';
import { DAY } from './rules.ts';
import { harness } from './testing.ts';

// September 2026: 1st is a Tuesday. 09:00 UTC = 11:00 in Paris.
function story() {
  const h = harness(new Date('2026-09-01T09:00:00.000Z'));
  const ids: Record<string, string> = {};
  for (const displayName of ['Alex', 'Sam', 'Camille', 'Noé', 'Lou', 'Max']) {
    const [e] = h.run(joinMember(h.state, { displayName }, h.ctx));
    ids[displayName] = (e as MemberJoined).data.memberId;
  }
  const id = (name: string) => ids[name]!;
  const give = (giver: string, target: string, quote: string) => {
    const [e] = h.run(
      giveBaton(h.state, id(giver), { targetId: id(target), quote: `blague ${quote}` }, h.ctx),
    );
    return (e as BatonGiven).data.batonId;
  };
  const rate = (rater: string, batonId: string, value: Rating) =>
    h.run(rateJoke(h.state, id(rater), batonId, value, h.ctx));

  const s1 = give('Alex', 'Sam', 's1');
  rate('Camille', s1, 1);
  rate('Noé', s1, 1);
  rate('Lou', s1, 2);
  const s2 = give('Camille', 'Sam', 's2');
  rate('Alex', s2, 5);
  rate('Noé', s2, 1);
  rate('Lou', s2, 5);
  h.ctx.advance(DAY);
  const s3 = give('Noé', 'Sam', 's3');
  rate('Alex', s3, 4);
  give('Sam', 'Alex', 'a1');
  const a2 = give('Lou', 'Alex', 'a2');
  rate('Sam', a2, 2);
  const undone = give('Lou', 'Camille', 'annulée');
  h.run(undoBaton(h.state, id('Lou'), undone, h.ctx));
  h.ctx.advance(DAY);
  give('Sam', 'Sam', 's4');
  h.ctx.advance(29 * DAY); // 2026-10-02
  give('Alex', 'Sam', 'o1');
  return { ...h, id, s1, s2, s3, a2 };
}

const SEPTEMBER = { kind: 'month', year: 2026, month: 9 } as const;

describe('rewind', () => {
  it('sums up a member’s month', () => {
    const s = story();
    const r = rewind(s.state, s.id('Sam'), SEPTEMBER, s.ctx.now)!;
    expect(r.period).toMatchObject({
      key: '2026-09',
      label: 'septembre 2026',
      from: '2026-09-01',
      to: '2026-09-30',
      complete: true,
    });
    expect(r.me).toEqual({
      received: 4,
      given: 1,
      selfReported: 1,
      rank: 1,
      memberCount: 6,
    });
    expect(r.longestStreak).toBe(3);
    expect(r.busiestWeekday).toBe(1); // Tuesday
    expect(r.busiestHour).toBe(11);
    expect(r.duo).toMatchObject({ member: { displayName: 'Alex' }, exchanged: 2 });
    expect(r.ratingsGiven).toBe(1);
    expect(r.averageGiven).toBe(2);
    expect(r.archetype.code).toBe('recidiviste');
  });

  it('picks the signature joke (lowest score) and the most divisive one', () => {
    const s = story();
    const r = rewind(s.state, s.id('Sam'), SEPTEMBER, s.ctx.now)!;
    expect(r.worstJoke).toMatchObject({ id: s.s1, quote: 'blague s1', votes: 3 });
    expect(r.worstJoke?.average).toBeCloseTo(4 / 3);
    expect(r.divisiveJoke).toMatchObject({ id: s.s2, quote: 'blague s2' });
  });

  it('gives the team picture: total, podium, worst and best jokes of the period', () => {
    const s = story();
    const r = rewind(s.state, s.id('Sam'), SEPTEMBER, s.ctx.now)!;
    expect(r.team.total).toBe(6);
    expect(r.team.podium.map((p) => [p.member.displayName, p.received])).toEqual([
      ['Sam', 4],
      ['Alex', 2],
    ]);
    expect(r.team.jokeOfPeriod?.id).toBe(s.s1);
    // s2 (5, 1, 5) beats s3 (one 4): the Bayesian score does not trust a single vote.
    expect(r.team.bestJoke?.id).toBe(s.s2);
  });

  it('covers the whole year, current month included', () => {
    const s = story();
    const r = rewind(s.state, s.id('Sam'), { kind: 'year', year: 2026 }, s.ctx.now)!;
    expect(r.period).toMatchObject({ key: '2026', label: '2026', complete: false });
    expect(r.me.received).toBe(5);
  });

  it('gives quiet members an archetype too', () => {
    const s = story();
    const noe = rewind(s.state, s.id('Noé'), SEPTEMBER, s.ctx.now)!;
    expect(noe.me.received).toBe(0);
    expect(noe.me.rank).toBe(3);
    expect(noe.archetype.code).toBe('sage');
    expect(noe.worstJoke).toBeNull();
    expect(noe.duo).toMatchObject({ member: { displayName: 'Sam' }, exchanged: 1 });
    const max = rewind(s.state, s.id('Max'), SEPTEMBER, s.ctx.now)!;
    expect(max.archetype.code).toBe('fantome');
    expect(max.duo).toBeNull();
  });

  it('returns null for an unknown member', () => {
    const s = story();
    expect(rewind(s.state, 'ghost', SEPTEMBER, s.ctx.now)).toBeNull();
  });
});

describe('availableRewinds', () => {
  it('lists months and years with bâtons, newest first, flags unfinished ones', () => {
    const s = story();
    expect(availableRewinds(s.state, s.ctx.now)).toEqual({
      months: [
        {
          key: '2026-10',
          kind: 'month',
          label: 'octobre 2026',
          from: '2026-10-01',
          to: '2026-10-31',
          complete: false,
        },
        {
          key: '2026-09',
          kind: 'month',
          label: 'septembre 2026',
          from: '2026-09-01',
          to: '2026-09-30',
          complete: true,
        },
      ],
      years: [
        {
          key: '2026',
          kind: 'year',
          label: '2026',
          from: '2026-01-01',
          to: '2026-12-31',
          complete: false,
        },
      ],
    });
  });
});

describe('parseRewindKey', () => {
  it('reads month and year keys and rejects the rest', () => {
    expect(parseRewindKey('2026-09')).toEqual({ kind: 'month', year: 2026, month: 9 });
    expect(parseRewindKey('2026')).toEqual({ kind: 'year', year: 2026 });
    for (const bad of ['2026-13', '2026-00', '26', 'septembre', '2026-9']) {
      expect(parseRewindKey(bad)).toBeNull();
    }
  });
});

describe('archetypes', () => {
  function team(names: string[]) {
    const h = harness(new Date('2026-09-10T09:00:00.000Z'));
    const ids: Record<string, string> = {};
    for (const displayName of names) {
      const [e] = h.run(joinMember(h.state, { displayName }, h.ctx));
      ids[displayName] = (e as MemberJoined).data.memberId;
    }
    const id = (name: string) => ids[name]!;
    const give = (giver: string, target: string) => {
      const [e] = h.run(
        giveBaton(h.state, id(giver), { targetId: id(target), quote: 'une blague' }, h.ctx),
      );
      return (e as BatonGiven).data.batonId;
    };
    const archetype = (name: string) =>
      rewind(h.state, id(name), SEPTEMBER, h.ctx.now)!.archetype.code;
    return { ...h, id, give, archetype };
  }

  it('flags two bad jokes on the same day as a stand-up flash', () => {
    const t = team(['Sam', 'Noé', 'A', 'B', 'C']);
    t.give('A', 'Sam');
    t.give('B', 'Sam');
    for (const giver of ['A', 'B', 'C']) t.give(giver, 'Noé');
    expect(t.archetype('Sam')).toBe('eclair');
  });

  it('flags a harsh judge, an honest self-reporter and an amateur', () => {
    const t = team(['Juge', 'Honnête', 'Amateur', 'A', 'B', 'C', 'D', 'E']);
    t.give('A', 'Juge');
    t.give('Honnête', 'Honnête');
    t.give('B', 'Amateur');
    for (const [giver, target] of [
      ['A', 'B'],
      ['B', 'C'],
      ['C', 'D'],
      ['D', 'E'],
      ['E', 'A'],
    ]) {
      const joke = t.give(giver!, target!);
      t.run(rateJoke(t.state, t.id('Juge'), joke, 1, t.ctx));
    }
    expect(t.archetype('Juge')).toBe('juge');
    expect(t.archetype('Honnête')).toBe('honnete');
    expect(t.archetype('Amateur')).toBe('amateur');
  });
});

describe('periodInfo', () => {
  it('ends December on the 31st and keeps future periods incomplete', () => {
    const s = story();
    const december = rewind(
      s.state,
      s.id('Sam'),
      { kind: 'month', year: 2026, month: 12 },
      s.ctx.now,
    )!;
    expect(december.period).toMatchObject({
      key: '2026-12',
      from: '2026-12-01',
      to: '2026-12-31',
      complete: false,
    });
    expect(december.me.received).toBe(0);
    expect(december.busiestHour).toBeNull();
  });
});
