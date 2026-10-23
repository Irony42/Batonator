import { describe, expect, it } from 'vitest';
import { giveBaton, joinMember, undoBaton } from './commands.ts';
import type { BatonGiven, MemberJoined } from './events.ts';
import { DAY } from './rules.ts';
import { timeStats } from './stats.ts';
import { harness } from './testing.ts';

// 2026-10-06 is a Tuesday; 09:00 UTC = 11:00 in Paris.
function setup() {
  const h = harness(new Date('2026-10-06T09:00:00.000Z'));
  const ids: Record<string, string> = {};
  for (const displayName of ['Alex', 'Sam', 'Camille']) {
    const [e] = h.run(joinMember(h.state, { displayName }, h.ctx));
    ids[displayName] = (e as MemberJoined).data.memberId;
  }
  const id = (name: string) => ids[name]!;
  const give = (giver: string, target: string, jokeDate?: string) => {
    const [e] = h.run(
      giveBaton(h.state, id(giver), { targetId: id(target), quote: 'abc', jokeDate }, h.ctx),
    );
    return (e as BatonGiven).data.batonId;
  };
  return { ...h, id, give };
}

describe('timeStats', () => {
  it('counts team bâtons by weekday of the joke and by Paris hour of the bâton', () => {
    const s = setup();
    s.give('Alex', 'Sam'); // Tuesday, 11 h
    s.give('Camille', 'Sam', '2026-10-05'); // told Monday, planted Tuesday 11 h
    s.ctx.advance(DAY + 6 * 3_600_000);
    s.give('Sam', 'Alex'); // Wednesday, 17 h

    const stats = timeStats(s.state, null)!;
    expect(stats.member).toBeNull();
    expect(stats.total).toBe(3);
    expect(stats.byWeekday).toEqual([1, 1, 1, 0, 0, 0, 0]);
    expect(stats.byHour[11]).toBe(2);
    expect(stats.byHour[17]).toBe(1);
    expect(stats.byHour.reduce((a, b) => a + b, 0)).toBe(3);
    expect(stats.busiestHour).toBe(11);
    expect(stats.busiestWeekday).toBe(0); // tie: the earliest day wins
  });

  it('narrows to the jokes one member told and ignores undone bâtons', () => {
    const s = setup();
    s.give('Alex', 'Sam');
    const undone = s.give('Camille', 'Sam');
    s.run(undoBaton(s.state, s.id('Camille'), undone, s.ctx));
    s.give('Sam', 'Alex');

    const sam = timeStats(s.state, s.id('Sam'))!;
    expect(sam.member).toEqual({ id: s.id('Sam'), displayName: 'Sam', avatar: null });
    expect(sam.total).toBe(1);
    expect(sam.byWeekday[1]).toBe(1);
  });

  it('has no busiest slot without bâtons, and null for an unknown member', () => {
    const s = setup();
    expect(timeStats(s.state, s.id('Alex'))).toMatchObject({
      total: 0,
      busiestWeekday: null,
      busiestHour: null,
    });
    expect(timeStats(s.state, 'ghost')).toBeNull();
  });
});
