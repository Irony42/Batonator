import { describe, expect, it } from 'vitest';
import { giveBaton, joinMember, undoBaton } from './commands.ts';
import type { BatonGiven, MemberJoined } from './events.ts';
import { jokeCalendar, longestStreak } from './calendar.ts';
import { DAY } from './rules.ts';
import { harness } from './testing.ts';

// 2026-10-06 is a Tuesday.
function setup() {
  const h = harness(new Date('2026-10-06T09:00:00.000Z'));
  const ids: Record<string, string> = {};
  for (const displayName of ['Alex', 'Sam', 'Camille', 'Noé']) {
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

describe('jokeCalendar', () => {
  it('lays out whole weeks, Monday first, ending today', () => {
    const s = setup();
    const calendar = jokeCalendar(s.state, null, '2026-10-06', 53)!;
    expect(calendar.weeks).toHaveLength(53);
    expect(calendar.weeks.every((week) => week.length === 7)).toBe(true);
    expect(calendar.from).toBe('2025-10-06'); // Monday, 52 weeks before this Monday
    expect(calendar.weeks[0]![0]).toEqual({ day: '2025-10-06', count: 0 });
    const last = calendar.weeks.at(-1)!;
    expect(last[0]).toEqual({ day: '2026-10-05', count: 0 });
    expect(last[1]).toEqual({ day: '2026-10-06', count: 0 });
    expect(last.slice(2)).toEqual([null, null, null, null, null]); // future days
    expect(calendar.to).toBe('2026-10-06');
  });

  it('counts active bâtons per joke day, for the team or one member', () => {
    const s = setup();
    s.give('Alex', 'Sam');
    s.give('Camille', 'Sam');
    s.give('Noé', 'Alex', '2026-10-02');
    const undone = s.give('Noé', 'Sam');
    s.run(undoBaton(s.state, s.id('Noé'), undone, s.ctx));

    const team = jokeCalendar(s.state, null, '2026-10-06', 2)!;
    const counts = Object.fromEntries(
      team.weeks.flat().flatMap((d) => (d ? [[d.day, d.count]] : [])),
    );
    expect(counts['2026-10-06']).toBe(2);
    expect(counts['2026-10-02']).toBe(1);
    expect(team).toMatchObject({ total: 3, activeDays: 2, max: 2 });

    const sam = jokeCalendar(s.state, s.id('Sam'), '2026-10-06', 2)!;
    expect(sam).toMatchObject({ member: { displayName: 'Sam' }, total: 2, activeDays: 1 });
  });

  it('ignores jokes outside the window and returns null for an unknown member', () => {
    const s = setup();
    s.give('Alex', 'Sam', '2026-09-29');
    s.ctx.advance(DAY);
    expect(jokeCalendar(s.state, null, '2026-10-07', 1)).toMatchObject({ total: 0, max: 0 });
    expect(jokeCalendar(s.state, 'ghost', '2026-10-07', 1)).toBeNull();
  });
});

describe('longestStreak', () => {
  it('finds the longest run of consecutive days', () => {
    expect(longestStreak([])).toBe(0);
    expect(longestStreak(['2026-10-01'])).toBe(1);
    expect(longestStreak(['2026-09-29', '2026-09-30', '2026-10-01', '2026-09-30'])).toBe(3);
    expect(longestStreak(['2026-09-29', '2026-10-01'])).toBe(1);
  });

  it('does not break on a weekend: nobody works, nobody jokes', () => {
    // Wednesday, Thursday, Friday, then Monday: the empty Saturday and Sunday do not count.
    expect(
      longestStreak(['2026-10-05', '2026-09-30', '2026-10-01', '2026-10-02', '2026-10-05']),
    ).toBe(4);
    // Thursday then Monday: the Friday was a working day without a bâton.
    expect(longestStreak(['2026-10-01', '2026-10-05'])).toBe(1);
  });

  it('still counts a weekend day that has a bâton', () => {
    // Friday, Saturday, Monday.
    expect(longestStreak(['2026-10-02', '2026-10-03', '2026-10-05'])).toBe(3);
    expect(longestStreak(['2026-02-28', '2026-03-01'])).toBe(2);
  });
});
