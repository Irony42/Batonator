import { describe, expect, it } from 'vitest';
import { joinMember, joinWithAccount, linkAccount } from './commands.ts';
import type { MemberJoined } from './events.ts';
import { claimableMembers, memberIdForAccount } from './queries.ts';
import { replay } from './state.ts';
import { harness } from './testing.ts';

const SAM = { accountId: 'acc-sam', email: 'sam@shortways.com' };
const ALEX = { accountId: 'acc-alex', email: 'alex@shortways.com' };

function team() {
  const h = harness();
  const ids: Record<string, string> = {};
  for (const displayName of ['Alex', 'Sam']) {
    const [e] = h.run(joinMember(h.state, { displayName }, h.ctx));
    ids[displayName] = (e as MemberJoined).data.memberId;
  }
  return { ...h, id: (name: string) => ids[name]! };
}

describe('linkAccount', () => {
  it('ties a sign-in account to an existing member, for good', () => {
    const t = team();
    const [event] = t.run(linkAccount(t.state, SAM, t.id('Sam'), t.ctx));
    expect(event).toMatchObject({
      type: 'MemberLinked',
      actorId: t.id('Sam'),
      data: { memberId: t.id('Sam'), accountId: 'acc-sam', email: 'sam@shortways.com' },
    });
    expect(memberIdForAccount(t.state, 'acc-sam')).toBe(t.id('Sam'));
    expect(t.state.members.get(t.id('Sam'))).toMatchObject({ email: 'sam@shortways.com' });
  });

  it('refuses a second account on a member, and a second member for an account', () => {
    const t = team();
    t.run(linkAccount(t.state, SAM, t.id('Sam'), t.ctx));
    expect(linkAccount(t.state, ALEX, t.id('Sam'), t.ctx)).toMatchObject({
      error: { code: 'CONFLICT' },
    });
    expect(linkAccount(t.state, SAM, t.id('Alex'), t.ctx)).toMatchObject({
      error: { code: 'CONFLICT' },
    });
  });

  it('refuses unknown members and empty accounts', () => {
    const t = team();
    expect(linkAccount(t.state, SAM, 'ghost', t.ctx)).toMatchObject({
      error: { code: 'NOT_FOUND' },
    });
    expect(
      linkAccount(t.state, { accountId: ' ', email: 'x@y.z' }, t.id('Sam'), t.ctx),
    ).toMatchObject({
      error: { code: 'VALIDATION' },
    });
  });
});

describe('joinWithAccount', () => {
  it('creates the member and links the account in one command', () => {
    const t = team();
    const events = t.run(joinWithAccount(t.state, ALEX, { displayName: 'Camille' }, t.ctx));
    expect(events.map((e) => e.type)).toEqual(['MemberJoined', 'MemberLinked']);
    const memberId = memberIdForAccount(t.state, 'acc-alex')!;
    expect(t.state.members.get(memberId)).toMatchObject({ displayName: 'Camille' });
  });

  it('refuses an account already linked, and keeps the name rules', () => {
    const t = team();
    t.run(linkAccount(t.state, SAM, t.id('Sam'), t.ctx));
    expect(joinWithAccount(t.state, SAM, { displayName: 'Nouveau' }, t.ctx)).toMatchObject({
      error: { code: 'CONFLICT' },
    });
    expect(joinWithAccount(t.state, ALEX, { displayName: 'sam' }, t.ctx)).toMatchObject({
      error: { code: 'CONFLICT' },
    });
  });
});

describe('claimableMembers', () => {
  it('lists members nobody has claimed yet, alphabetically', () => {
    const t = team();
    expect(claimableMembers(t.state).map((m) => m.displayName)).toEqual(['Alex', 'Sam']);
    t.run(linkAccount(t.state, SAM, t.id('Sam'), t.ctx));
    expect(claimableMembers(t.state).map((m) => m.displayName)).toEqual(['Alex']);
    expect(memberIdForAccount(t.state, 'unknown')).toBeNull();
  });

  it('rebuilds links from the log', () => {
    const t = team();
    t.run(linkAccount(t.state, SAM, t.id('Sam'), t.ctx));
    expect(memberIdForAccount(replay(t.log), 'acc-sam')).toBe(t.id('Sam'));
  });
});
