import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { BoardRow, MemberView } from '@batonator/domain';
import { createApp } from './app.ts';
import { SqliteEventStore } from './eventStore.ts';
import { ACCOUNT_HEADER, MEMBER_HEADER, SERVICE_HEADER, trustedHeaderAccount } from './identity.ts';
import { BatonatorService } from './service.ts';

function boot(signedIn = false) {
  const store = new SqliteEventStore(':memory:');
  const service = new BatonatorService(store, { now: () => new Date() }, randomUUID);
  const app = createApp({
    service,
    avatars: store.avatars,
    account: signedIn ? trustedHeaderAccount : undefined,
  });
  return { app, store };
}

/** A local board with history, exported the way the backup does it. */
async function localExport() {
  const { app } = boot();
  const join = async (displayName: string) => {
    const res = await app.request('/api/members', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ displayName }),
    });
    return ((await res.json()) as MemberView).id;
  };
  const alex = await join('Alex');
  const sam = await join('Sam');
  await app.request('/api/batons', {
    method: 'POST',
    headers: { 'content-type': 'application/json', [MEMBER_HEADER]: alex },
    body: JSON.stringify({ targetId: sam, quote: 'à importer' }),
  });
  const ndjson = await (await app.request('/api/export')).text();
  const board = (await (await app.request('/api/board')).json()) as BoardRow[];
  return { ndjson, board };
}

const importLog = (
  app: ReturnType<typeof createApp>,
  body: string,
  headers: Record<string, string> = {},
) =>
  app.request('/api/admin/import', {
    method: 'POST',
    headers: { 'content-type': 'application/x-ndjson', ...headers },
    body,
  });

describe('POST /api/admin/import (one-time migration)', () => {
  it('loads a full log into an empty board, behind Access with the service token', async () => {
    const { ndjson, board } = await localExport();
    const { app, store } = boot(true);
    const res = await importLog(app, ndjson, { [SERVICE_HEADER]: '1' });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ imported: 3 });
    expect(store.count()).toBe(3);
    expect(await (await app.request('/api/board')).json()).toEqual(board);
  });

  it('refuses a signed-in member, even on an empty board', async () => {
    const { ndjson } = await localExport();
    const { app, store } = boot(true);
    const sam = JSON.stringify({ accountId: 'acc-sam', email: 'sam@example.com' });
    expect((await importLog(app, ndjson, { [ACCOUNT_HEADER]: sam })).status).toBe(403);
    expect((await importLog(app, ndjson)).status).toBe(403);
    expect(store.count()).toBe(0);
  });

  it('refuses to import into a board that already has events', async () => {
    const { ndjson } = await localExport();
    const { app } = boot();
    expect((await importLog(app, ndjson)).status).toBe(200);
    const again = await importLog(app, ndjson);
    expect(again.status).toBe(409);
  });

  it('refuses a log that does not replay, and writes nothing', async () => {
    const { ndjson } = await localExport();
    const { app, store } = boot();
    const withoutMembers = ndjson
      .split('\n')
      .filter((line) => line && !line.includes('MemberJoined'))
      .join('\n');
    expect((await importLog(app, withoutMembers)).status).toBe(422);
    expect((await importLog(app, 'pas du json\n')).status).toBe(422);
    expect((await importLog(app, '{"type":"BatonStolen"}\n')).status).toBe(422);
    expect((await importLog(app, '')).status).toBe(422);
    expect(store.count()).toBe(0);
  });

  it('refuses events without a schema version: a rating would be read on the wrong scale', async () => {
    const { ndjson } = await localExport();
    const { app, store } = boot();
    const unversioned = ndjson
      .split('\n')
      .filter(Boolean)
      .map((line) => {
        const event = JSON.parse(line) as Record<string, unknown>;
        delete event.schemaVersion;
        return JSON.stringify(event);
      })
      .join('\n');
    expect((await importLog(app, unversioned)).status).toBe(422);
    expect(store.count()).toBe(0);
  });
});
