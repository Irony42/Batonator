import { describe, expect, it } from 'vitest';
import { giveBaton, joinMember, rateJoke } from './commands.ts';
import type { BatonGiven, MemberJoined } from './events.ts';
import { rewind, type Archetype } from './rewind.ts';
import { archetypeLine, rewindCard } from './rewindCard.ts';
import { DAY } from './rules.ts';
import { harness } from './testing.ts';

const SEPTEMBER = { kind: 'month', year: 2026, month: 9 } as const;
const COLLEAGUES = ['Camille Rivière', 'Noé Martin', 'Lou Dupont'];

// Sam's month names every colleague somewhere: duo, podium, givers and authors of the jokes.
function story() {
  const h = harness(new Date('2026-09-01T09:00:00.000Z'));
  const ids: Record<string, string> = {};
  for (const displayName of ['Sam', ...COLLEAGUES, 'Max']) {
    const [e] = h.run(joinMember(h.state, { displayName }, h.ctx));
    ids[displayName] = (e as MemberJoined).data.memberId;
  }
  const id = (name: string) => ids[name]!;
  const give = (giver: string, target: string, quote: string) => {
    const [e] = h.run(giveBaton(h.state, id(giver), { targetId: id(target), quote }, h.ctx));
    return (e as BatonGiven).data.batonId;
  };
  const joke = give('Camille Rivière', 'Sam', 'Noé Martin et Lou Dupont entrent dans un bar');
  h.run(rateJoke(h.state, id('Noé Martin'), joke, 5, h.ctx));
  h.run(rateJoke(h.state, id('Lou Dupont'), joke, 1, h.ctx));
  h.run(rateJoke(h.state, id('Max'), joke, 3, h.ctx));
  h.ctx.advance(DAY);
  give('Noé Martin', 'Sam', 'deuxième');
  give('Sam', 'Lou Dupont', 'pour Lou');
  give('Lou Dupont', 'Camille Rivière', 'pour Camille');
  give('Lou Dupont', 'Camille Rivière', 'encore Camille');
  h.ctx.advance(30 * DAY); // 2026-10-02: September is over
  return { ...h, id };
}

describe('rewindCard', () => {
  it('keeps what the card shows: name, period, bâtons, rank, archetype and streak', () => {
    const s = story();
    const r = rewind(s.state, s.id('Sam'), SEPTEMBER, s.ctx.now)!;
    expect(rewindCard(r)).toEqual({
      name: 'Sam',
      period: { key: '2026-09', kind: 'month', label: 'septembre 2026', complete: true },
      received: 2,
      rank: 1,
      memberCount: 5,
      longestStreak: 2,
      archetype: {
        code: 'amateur',
        title: 'Amateur éclairé',
        line: 'Quelques blagues, rien d’irréparable.',
      },
    });
  });

  it('never names a colleague, even when the Rewind does', () => {
    const s = story();
    const r = rewind(s.state, s.id('Sam'), SEPTEMBER, s.ctx.now)!;
    const rewindText = JSON.stringify(r);
    const cardText = JSON.stringify(rewindCard(r));
    for (const name of COLLEAGUES) {
      expect(rewindText).toContain(name);
      expect(cardText).not.toContain(name);
    }
    for (const word of ['Noé', 'Lou', 'Camille', 'Max', 'bar'])
      expect(cardText).not.toContain(word);
  });

  it('marks a period still running', () => {
    const s = story();
    const r = rewind(s.state, s.id('Sam'), { kind: 'year', year: 2026 }, s.ctx.now)!;
    expect(rewindCard(r).period).toEqual({
      key: '2026',
      kind: 'year',
      label: '2026',
      complete: false,
    });
  });

  it('has a line, without a name, for every archetype', () => {
    const codes: Archetype['code'][] = [
      'fantome',
      'sage',
      'recidiviste',
      'eclair',
      'juge',
      'honnete',
      'amateur',
    ];
    const lines = codes.map(archetypeLine);
    expect(new Set(lines).size).toBe(codes.length);
    for (const line of lines) expect(line).toMatch(/^\S.*[.?!]$/);
  });
});
