import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { joinMember, type JokeView, type MemberJoined, type MemberView } from '@batonator/domain';
import { createApp } from './app.ts';
import { SqliteEventStore } from './eventStore.ts';
import { ACCOUNT_HEADER, MEMBER_HEADER, trustedHeaderAccount } from './identity.ts';
import { BatonatorService } from './service.ts';

interface Me {
  mode: 'dev' | 'account';
  email?: string;
  member: MemberView | null;
  claimable?: MemberView[];
}

const SAM = { accountId: 'acc-sam', email: 'sam@shortways.com' };
const ALEX = { accountId: 'acc-alex', email: 'alex@shortways.com' };

/** The app as deployed behind Cloudflare Access: identity comes from a trusted header. */
function bootAccounts() {
  const store = new SqliteEventStore(':memory:');
  const service = new BatonatorService(
    store,
    { now: () => new Date('2026-10-13T09:00:00.000Z') },
    randomUUID,
  );
  const app = createApp({ service, avatars: store.avatars, account: trustedHeaderAccount });
  const call = async (
    method: string,
    path: string,
    opts: { account?: object; body?: unknown; headers?: Record<string, string> } = {},
  ) => {
    const headers: Record<string, string> = { 'content-type': 'application/json', ...opts.headers };
    if (opts.account) headers[ACCOUNT_HEADER] = JSON.stringify(opts.account);
    const res = await app.request(`/api${path}`, {
      method,
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
    return { status: res.status, json: await res.json() };
  };
  return { call, service };
}

describe('signed-in mode (behind Cloudflare Access)', () => {
  it('welcomes a new account: no member yet, members to claim', async () => {
    const { call } = bootAccounts();
    await call('POST', '/me/join', { account: ALEX, body: { displayName: 'Alex' } });

    const me = (await call('GET', '/me', { account: SAM })).json as Me;
    expect(me).toMatchObject({ mode: 'account', email: 'sam@shortways.com', member: null });
    expect(me.claimable).toEqual([]);
  });

  it('lets a newcomer join, then recognises them on every request', async () => {
    const { call } = bootAccounts();
    const joined = await call('POST', '/me/join', { account: SAM, body: { displayName: 'Sam' } });
    expect(joined.status).toBe(201);
    expect((joined.json as Me).member).toMatchObject({ displayName: 'Sam' });

    const me = (await call('GET', '/me', { account: SAM })).json as Me;
    expect(me.member?.displayName).toBe('Sam');
    expect(
      (await call('POST', '/me/join', { account: SAM, body: { displayName: 'Encore' } })).status,
    ).toBe(409);
  });

  it('lets an existing member be claimed once ("C’est moi")', async () => {
    const { call, service } = bootAccounts();
    // A member created before sign-in existed (imported from the local version).
    const joined = service.execute((state, ctx) =>
      joinMember(state, { displayName: 'Camille' }, ctx),
    );
    const camille = joined.ok ? (joined.value[0] as MemberJoined).data.memberId : '';

    const before = (await call('GET', '/me', { account: SAM })).json as Me;
    expect(before.claimable?.map((m) => m.displayName)).toEqual(['Camille']);

    const linked = await call('POST', '/me/link', { account: SAM, body: { memberId: camille } });
    expect(linked.status).toBe(200);
    expect((linked.json as Me).member?.id).toBe(camille);
    expect(
      (await call('POST', '/me/link', { account: ALEX, body: { memberId: camille } })).status,
    ).toBe(409);
    expect(
      (await call('POST', '/me/link', { account: ALEX, body: { memberId: 'ghost' } })).status,
    ).toBe(404);
  });

  it('acts as the signed-in member and ignores the local-mode header', async () => {
    const { call } = bootAccounts();
    const sam = (
      (await call('POST', '/me/join', { account: SAM, body: { displayName: 'Sam' } })).json as Me
    ).member!;
    const alex = (
      (await call('POST', '/me/join', { account: ALEX, body: { displayName: 'Alex' } })).json as Me
    ).member!;

    const given = await call('POST', '/batons', {
      account: ALEX,
      headers: { [MEMBER_HEADER]: sam.id },
      body: { targetId: sam.id, quote: 'signée par Alex' },
    });
    expect(given.status).toBe(201);
    expect((given.json as JokeView).giver.id).toBe(alex.id);
  });

  it('refuses requests without an account, broken headers and open sign-ups', async () => {
    const { call } = bootAccounts();
    expect((await call('GET', '/me')).status).toBe(401);
    expect(
      (await call('GET', '/me', { headers: { [ACCOUNT_HEADER]: 'pas du json' } })).status,
    ).toBe(401);
    expect((await call('GET', '/me', { account: { accountId: 'x' } })).status).toBe(401);
    expect(
      (await call('POST', '/batons', { body: { targetId: 'x', quote: 'anonyme' } })).status,
    ).toBe(401);
    expect(
      (await call('POST', '/members', { account: SAM, body: { displayName: 'Intrus' } })).status,
    ).toBe(403);
  });
});

describe('local mode', () => {
  it('reports the dev mode and the member chosen in the picker', async () => {
    const store = new SqliteEventStore(':memory:');
    const service = new BatonatorService(store, { now: () => new Date() }, randomUUID);
    const app = createApp({ service, avatars: store.avatars });
    const res = await app.request('/api/members', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ displayName: 'Sam' }),
    });
    const sam = ((await res.json()) as MemberView).id;
    const me = await (await app.request('/api/me', { headers: { [MEMBER_HEADER]: sam } })).json();
    expect(me).toEqual({ mode: 'dev', member: { id: sam, displayName: 'Sam', avatar: null } });
    const link = await app.request('/api/me/link', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ memberId: sam }),
    });
    expect(link.status).toBe(404);
  });
});
