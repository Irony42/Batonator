import { describe, expect, it } from 'vitest';
import { changeAvatar, joinMember, removeAvatar } from './commands.ts';
import type { MemberJoined } from './events.ts';
import { listMembers, memberView } from './members.ts';
import { replay } from './state.ts';
import { harness } from './testing.ts';

const PHOTO = 'a'.repeat(64);
const OTHER = 'b'.repeat(64);

function team() {
  const h = harness();
  const ids: Record<string, string> = {};
  for (const displayName of ['Alex', 'Sam']) {
    const [e] = h.run(joinMember(h.state, { displayName }, h.ctx));
    ids[displayName] = (e as MemberJoined).data.memberId;
  }
  return { ...h, id: (name: string) => ids[name]! };
}

describe('changeAvatar (#72)', () => {
  it('records the photo hash on the member who asked, and every view shows it', () => {
    const t = team();
    const [event] = t.run(changeAvatar(t.state, t.id('Sam'), PHOTO, t.ctx));
    expect(event).toMatchObject({
      type: 'AvatarChanged',
      actorId: t.id('Sam'),
      data: { memberId: t.id('Sam'), avatarHash: PHOTO },
    });
    expect(memberView(t.state, t.id('Sam'))).toEqual({
      id: t.id('Sam'),
      displayName: 'Sam',
      avatar: PHOTO,
    });
    expect(memberView(t.state, t.id('Alex')).avatar).toBeNull();
    expect(listMembers(t.state).find((m) => m.displayName === 'Sam')?.avatar).toBe(PHOTO);
  });

  it('replaces the previous photo, and records nothing when it is the same one', () => {
    const t = team();
    t.run(changeAvatar(t.state, t.id('Sam'), PHOTO, t.ctx));
    expect(changeAvatar(t.state, t.id('Sam'), PHOTO, t.ctx)).toEqual({ ok: true, value: [] });
    t.run(changeAvatar(t.state, t.id('Sam'), OTHER, t.ctx));
    expect(memberView(t.state, t.id('Sam')).avatar).toBe(OTHER);
  });

  it('refuses an unknown member and a malformed hash', () => {
    const t = team();
    expect(changeAvatar(t.state, 'nobody', PHOTO, t.ctx)).toMatchObject({
      error: { code: 'UNKNOWN_MEMBER' },
    });
    for (const bad of ['', 'abc', 'A'.repeat(64), `${PHOTO}0`, '../etc/passwd']) {
      expect(changeAvatar(t.state, t.id('Sam'), bad, t.ctx)).toMatchObject({
        error: { code: 'VALIDATION' },
      });
    }
  });
});

describe('removeAvatar (#72)', () => {
  it('brings back the initials, and records nothing without a photo', () => {
    const t = team();
    expect(removeAvatar(t.state, t.id('Sam'), t.ctx)).toEqual({ ok: true, value: [] });
    t.run(changeAvatar(t.state, t.id('Sam'), PHOTO, t.ctx));
    const [event] = t.run(removeAvatar(t.state, t.id('Sam'), t.ctx));
    expect(event).toMatchObject({ type: 'AvatarRemoved', data: { memberId: t.id('Sam') } });
    expect(memberView(t.state, t.id('Sam')).avatar).toBeNull();
    expect(removeAvatar(t.state, 'nobody', t.ctx)).toMatchObject({
      error: { code: 'UNKNOWN_MEMBER' },
    });
  });

  it('replays to the same photos', () => {
    const t = team();
    t.run(changeAvatar(t.state, t.id('Sam'), PHOTO, t.ctx));
    t.run(changeAvatar(t.state, t.id('Alex'), OTHER, t.ctx));
    t.run(removeAvatar(t.state, t.id('Alex'), t.ctx));
    const rebuilt = replay(t.log);
    expect(memberView(rebuilt, t.id('Sam')).avatar).toBe(PHOTO);
    expect(memberView(rebuilt, t.id('Alex')).avatar).toBeNull();
  });
});
