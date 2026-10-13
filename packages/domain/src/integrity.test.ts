import { describe, expect, it } from 'vitest';
import { giveBaton, joinMember, rateJoke } from './commands.ts';
import type { DomainEvent, MemberJoined } from './events.ts';
import { verifyLog } from './integrity.ts';
import { harness } from './testing.ts';

function history() {
  const h = harness();
  const ids = ['Alex', 'Sam', 'Camille'].map((displayName) => {
    const [e] = h.run(joinMember(h.state, { displayName }, h.ctx));
    return (e as MemberJoined).data.memberId;
  });
  const [alex, sam, camille] = ids as [string, string, string];
  const [given] = h.run(giveBaton(h.state, alex, { targetId: sam, quote: 'une blague' }, h.ctx));
  const batonId = (given as Extract<DomainEvent, { type: 'BatonGiven' }>).data.batonId;
  h.run(rateJoke(h.state, camille, batonId, 4, h.ctx));
  return h.log;
}

describe('verifyLog', () => {
  it('accepts a log produced by the commands', () => {
    expect(verifyLog(history())).toEqual([]);
  });

  it('finds bâtons and ratings that point to unknown members', () => {
    const log = history().filter((e) => e.type !== 'MemberJoined');
    const problems = verifyLog(log);
    expect(problems.length).toBeGreaterThan(0);
    expect(problems[0]).toMatch(/membre inconnu/);
  });

  it('finds duplicated events and events that do not replay', () => {
    const log = history();
    expect(verifyLog([...log, log[0]!])).toEqual([expect.stringMatching(/en double/)]);
    const orphanUndo: DomainEvent = {
      ...log[0]!,
      eventId: 'x',
      type: 'BatonUndone',
      data: { batonId: 'nope', givenEventId: 'nope' },
    };
    expect(verifyLog([...log, orphanUndo])).toEqual([expect.stringMatching(/unknown baton/)]);
  });
});
