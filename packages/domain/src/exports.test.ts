import { describe, expect, it } from 'vitest';
import { giveBaton, joinMember, rateJoke, undoBaton } from './commands.ts';
import type { BatonGiven, MemberJoined, Rating } from './events.ts';
import { exportRows } from './exports.ts';
import { harness } from './testing.ts';
import { localDateTime, localTime, weekdayOf } from './time.ts';

function setup() {
  const h = harness(new Date('2026-10-06T09:42:00.000Z'));
  const ids: Record<string, string> = {};
  for (const displayName of ['Alex', 'Sam', 'Camille', 'Noé']) {
    const [e] = h.run(joinMember(h.state, { displayName }, h.ctx));
    ids[displayName] = (e as MemberJoined).data.memberId;
  }
  const id = (name: string) => ids[name]!;
  const give = (giver: string, target: string, quote: string, extra = {}) => {
    const [e] = h.run(
      giveBaton(h.state, id(giver), { targetId: id(target), quote, ...extra }, h.ctx),
    );
    return (e as BatonGiven).data.batonId;
  };
  const rate = (rater: string, batonId: string, value: Rating) =>
    h.run(rateJoke(h.state, id(rater), batonId, value, h.ctx));
  return { ...h, id, give, rate };
}

describe('exportRows', () => {
  it('exports every bâton, oldest first, with names, status and Paris time', () => {
    const s = setup();
    const first = s.give('Alex', 'Sam', 'première', {
      context: 'en daily',
      witnesses: [] as string[],
    });
    s.ctx.advance(1000);
    const undone = s.give('Camille', 'Sam', 'annulée');
    s.run(undoBaton(s.state, s.id('Camille'), undone, s.ctx));

    const rows = exportRows(s.state, null);
    expect(rows.map((r) => r.id)).toEqual([first, undone]);
    expect(rows[0]).toMatchObject({
      jokeDate: '2026-10-06',
      givenAt: '2026-10-06 11:42',
      author: 'Sam',
      giver: 'Alex',
      quote: 'première',
      context: 'en daily',
      witnesses: '',
      status: 'active',
    });
    expect(rows[1]?.status).toBe('undone');
  });

  it('lists witnesses by name and keeps averages hidden until the viewer voted', () => {
    const s = setup();
    const joke = s.give('Alex', 'Sam', 'notée', { witnesses: [s.id('Noé'), s.id('Camille')] });
    s.rate('Camille', joke, 4);
    s.rate('Noé', joke, 1);

    expect(exportRows(s.state, null)[0]).toMatchObject({
      witnesses: 'Noé, Camille',
      votes: 2,
      average: null,
    });
    expect(exportRows(s.state, s.id('Camille'))[0]?.average).toBe(2.5);
    expect(exportRows(s.state, s.id('Sam'))[0]?.average).toBe(2.5);
  });
});

describe('time', () => {
  it('converts instants to Paris local time, summer and winter', () => {
    expect(localTime('2026-10-06T09:42:00.000Z')).toEqual({
      day: '2026-10-06',
      hour: 11,
      minute: 42,
    });
    expect(localTime('2026-12-31T23:30:00.000Z')).toEqual({
      day: '2027-01-01',
      hour: 0,
      minute: 30,
    });
    expect(localDateTime('2026-01-15T08:05:00.000Z')).toBe('2026-01-15 09:05');
  });

  it('numbers weekdays from Monday', () => {
    expect(weekdayOf('2026-10-05')).toBe(0); // Monday
    expect(weekdayOf('2026-10-11')).toBe(6); // Sunday
  });
});
