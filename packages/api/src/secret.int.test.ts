import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { JokeView, MemberView } from '@batonator/domain';
import { createApp } from './app.ts';
import { SqliteEventStore } from './eventStore.ts';
import { ACCOUNT_HEADER, SERVICE_HEADER, trustedHeaderAccount } from './identity.ts';
import { BatonatorService } from './service.ts';

// Secret défense (#83), as deployed behind Cloudflare Access: the bâton counts, the joke is read
// by its author, its giver and the witnesses only, and no route lets anyone else read it.

const SECRET = 'SENTINELLE-blague-secrete';
const SECRET_CONTEXT = 'SENTINELLE-contexte-secret';

function boot() {
  const store = new SqliteEventStore(':memory:');
  const service = new BatonatorService(
    store,
    { now: () => new Date('2026-10-13T09:00:00.000Z') },
    randomUUID,
  );
  const app = createApp({ service, avatars: store.avatars, account: trustedHeaderAccount });
  const request = (
    method: string,
    path: string,
    opts: { as?: string; body?: unknown; headers?: Record<string, string> } = {},
  ) => {
    const headers: Record<string, string> = { 'content-type': 'application/json', ...opts.headers };
    if (opts.as) headers[ACCOUNT_HEADER] = JSON.stringify(account(opts.as));
    return app.request(`/api${path}`, {
      method,
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
  };
  const call = async (method: string, path: string, opts: Parameters<typeof request>[2] = {}) => {
    const res = await request(method, path, opts);
    const text = await res.text();
    const json = res.headers.get('content-type')?.startsWith('application/json')
      ? JSON.parse(text)
      : text;
    return { status: res.status, json, text };
  };
  const join = async (name: string) => {
    const res = await call('POST', '/me/join', { as: name, body: { displayName: name } });
    return (res.json.member as MemberView).id;
  };
  return { app, call, join };
}

const account = (name: string) => ({ accountId: `acc-${name}`, email: `${name}@shortways.com` });

/** Alex gives Sam a secret bâton heard by Camille; Noé is not in the secret. */
async function secretJoke() {
  const t = boot();
  const ids = {
    alex: await t.join('alex'),
    sam: await t.join('sam'),
    camille: await t.join('camille'),
    noe: await t.join('noe'),
  };
  const given = await t.call('POST', '/batons', {
    as: 'alex',
    headers: { 'idempotency-key': 'k1' },
    body: {
      targetId: ids.sam,
      quote: SECRET,
      context: SECRET_CONTEXT,
      witnesses: [ids.camille],
      secret: true,
    },
  });
  expect(given.status).toBe(201);
  const batonId = (given.json as JokeView).id;
  await t.call('POST', '/batons', {
    as: 'noe',
    headers: { 'idempotency-key': 'k2' },
    body: { targetId: ids.camille, quote: 'une blague publique' },
  });
  return { ...t, ids, batonId };
}

describe('secret défense (#83)', () => {
  it('gives a secret bâton: the giver reads it, it is marked secret', async () => {
    const t = await secretJoke();
    const mine = await t.call('GET', `/batons/${t.batonId}`, { as: 'alex' });
    expect(mine.json).toMatchObject({ secret: true, quote: SECRET, context: SECRET_CONTEXT });
    const theirs = await t.call('GET', `/batons/${t.batonId}`, { as: 'noe' });
    expect(theirs.json).toMatchObject({ secret: true, quote: null, context: null });
  });

  it('lets the author or the giver hide and reveal, nobody else', async () => {
    const t = await secretJoke();
    const path = `/batons/${t.batonId}`;
    expect((await t.call('POST', `${path}/reveal`)).status).toBe(401);
    expect((await t.call('POST', `${path}/reveal`, { as: 'camille' })).status).toBe(403);
    expect((await t.call('POST', `${path}/reveal`, { as: 'noe' })).status).toBe(403);
    expect((await t.call('POST', '/batons/nope/hide', { as: 'sam' })).status).toBe(404);

    const revealed = await t.call('POST', `${path}/reveal`, { as: 'sam' });
    expect(revealed.status).toBe(200);
    expect(revealed.json).toMatchObject({ secret: false, quote: SECRET });
    expect((await t.call('GET', path, { as: 'noe' })).json).toMatchObject({ quote: SECRET });

    const hidden = await t.call('POST', `${path}/hide`, { as: 'alex' });
    expect(hidden.status).toBe(200);
    expect((await t.call('GET', path, { as: 'noe' })).json).toMatchObject({ quote: null });
  });

  it('refuses any rating while it is secret', async () => {
    const t = await secretJoke();
    for (const rater of ['camille', 'noe']) {
      const res = await t.call('PUT', `/batons/${t.batonId}/rating`, {
        as: rater,
        body: { score: 4 },
      });
      expect(res.status).toBe(403);
    }
  });

  it('never lets an outsider read it, through any GET route', async () => {
    const t = await secretJoke();
    const paths = t.app.routes
      .filter((route) => route.method === 'GET' && route.path.startsWith('/api/'))
      .map((route) => route.path.slice('/api'.length));
    // Every GET route is listed here, so a new one cannot slip past this test unnoticed.
    expect([...new Set(paths)].sort()).toEqual([
      '/achievements',
      '/batons',
      '/batons/:id',
      '/batons/to-rate',
      '/board',
      '/calendar',
      '/export',
      '/export.csv',
      '/health',
      '/me',
      '/members',
      '/members/:id',
      '/members/:id/achievements',
      '/members/:id/avatar',
      '/rewinds',
      '/rewinds/:key',
      '/stars',
      '/stats',
      '/top',
    ]);
    const urls = paths.flatMap((path) => {
      if (path === '/rewinds/:key') {
        return ['2026-10', '2026'].map((key) => `/rewinds/${key}?member=${t.ids.sam}`);
      }
      if (path === '/top') return ['week', 'month', 'year', 'all'].map((p) => `/top?period=${p}`);
      const id = path.startsWith('/batons') ? t.batonId : t.ids.sam;
      return [`${path.replace(':id', id)}?member=${t.ids.sam}&limit=100`];
    });
    let publicJokeSeen = false;
    for (const url of urls) {
      for (const as of ['noe', undefined]) {
        const res = await t.call('GET', url, { as });
        expect(res.text, `GET ${url} as ${as ?? 'nobody'}`).not.toContain('SENTINELLE');
        if (res.text.includes('une blague publique')) publicJokeSeen = true;
      }
    }
    expect(publicJokeSeen).toBe(true);
  });

  it('keeps the full log for the backup service only', async () => {
    const t = await secretJoke();
    expect((await t.call('GET', '/export', { as: 'sam' })).status).toBe(403);
    expect((await t.call('GET', '/export')).status).toBe(403);
    const backup = await t.call('GET', '/export', { headers: { [SERVICE_HEADER]: '1' } });
    expect(backup.status).toBe(200);
    // Hiding is not erasing: the backup keeps the text.
    expect(backup.text).toContain(SECRET);
  });
});
