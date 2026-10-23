import { createHash, randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { tmpdir } from 'node:os';
import { join as pathJoin } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RULES, type BoardRow, type MemberView } from '@batonator/domain';
import { createApp } from './app.ts';
import { SqliteEventStore } from './eventStore.ts';
import { MEMBER_HEADER } from './identity.ts';
import { BatonatorService } from './service.ts';

// A few bytes are enough: the server checks the signature, it does not decode the image.
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 9, 9]);
const WEBP = new Uint8Array(
  [...'RIFF']
    .map((ch) => ch.charCodeAt(0))
    .concat(
      [0, 0, 0, 0],
      [...'WEBPVP8 '].map((ch) => ch.charCodeAt(0)),
    ),
);
const hashOf = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex');

let dir: string;
let dbPath: string;
let stores: SqliteEventStore[];

function boot() {
  const store = new SqliteEventStore(dbPath);
  stores.push(store);
  const service = new BatonatorService(store, { now: () => new Date() }, randomUUID);
  const app = createApp({ service, avatars: store.avatars });
  const request = (
    method: string,
    path: string,
    opts: {
      as?: string;
      body?: string | Uint8Array<ArrayBuffer>;
      key?: string;
      headers?: Record<string, string>;
    } = {},
  ) => {
    const headers: Record<string, string> = { ...opts.headers };
    if (opts.as) headers[MEMBER_HEADER] = opts.as;
    if (opts.key) headers['idempotency-key'] = opts.key;
    return app.request(`/api${path}`, { method, headers, body: opts.body });
  };
  const upload = (as: string | undefined, id: string, body: Uint8Array, key?: string) =>
    request('POST', `/members/${id}/avatar`, {
      as,
      body: body as Uint8Array<ArrayBuffer>,
      key,
      headers: { 'content-type': 'image/jpeg' },
    });
  const join = async (displayName: string) => {
    const res = await request('POST', '/members', {
      body: JSON.stringify({ displayName }),
      headers: { 'content-type': 'application/json' },
    });
    return ((await res.json()) as MemberView).id;
  };
  return { store, request, upload, join };
}

beforeEach(() => {
  dir = mkdtempSync(pathJoin(tmpdir(), 'batonator-'));
  dbPath = pathJoin(dir, 'test.sqlite');
  stores = [];
});

afterEach(() => {
  for (const store of stores) store.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('profile photo (#72)', () => {
  it('uploads my photo, shows it on every member view and serves it with a long cache', async () => {
    const { request, upload, join } = boot();
    const sam = await join('Sam');
    const res = await upload(sam, sam, JPEG, 'photo-1');
    expect(res.status).toBe(200);
    const hash = hashOf(JPEG);
    expect(await res.json()).toEqual({ id: sam, displayName: 'Sam', avatar: hash });

    const members = (await (await request('GET', '/members')).json()) as MemberView[];
    expect(members).toEqual([{ id: sam, displayName: 'Sam', avatar: hash }]);
    const board = (await (await request('GET', '/board')).json()) as BoardRow[];
    expect(board[0]?.member.avatar).toBe(hash);

    const photo = await request('GET', `/members/${sam}/avatar?v=${hash}`);
    expect(photo.status).toBe(200);
    expect(photo.headers.get('content-type')).toBe('image/jpeg');
    expect(photo.headers.get('etag')).toBe(`"${hash}"`);
    expect(photo.headers.get('cache-control')).toBe('private, max-age=31536000, immutable');
    expect(photo.headers.get('x-content-type-options')).toBe('nosniff');
    expect(new Uint8Array(await photo.arrayBuffer())).toEqual(JPEG);

    const unversioned = await request('GET', `/members/${sam}/avatar`);
    expect(unversioned.headers.get('cache-control')).toBe('private, no-cache');
    const revalidated = await request('GET', `/members/${sam}/avatar`, {
      headers: { 'if-none-match': `"${hash}"` },
    });
    expect(revalidated.status).toBe(304);
  });

  it('accepts PNG and WebP, by their bytes, whatever the declared type', async () => {
    const { request, upload, join } = boot();
    const sam = await join('Sam');
    expect((await upload(sam, sam, PNG)).status).toBe(200);
    expect((await request('GET', `/members/${sam}/avatar`)).headers.get('content-type')).toBe(
      'image/png',
    );
    expect((await upload(sam, sam, WEBP)).status).toBe(200);
    expect((await request('GET', `/members/${sam}/avatar`)).headers.get('content-type')).toBe(
      'image/webp',
    );
  });

  it('does not record a second change when the upload is retried with the same key', async () => {
    const { store, upload, join } = boot();
    const sam = await join('Sam');
    await upload(sam, sam, JPEG, 'photo-1');
    const before = store.count();
    expect((await upload(sam, sam, JPEG, 'photo-1')).status).toBe(200);
    expect((await upload(sam, sam, JPEG)).status).toBe(200); // same photo, no key: nothing new
    expect(store.count()).toBe(before);
  });

  it('refuses a key already used by another kind of request', async () => {
    const { request, upload, join } = boot();
    const sam = await join('Sam');
    await request('POST', '/members', {
      body: JSON.stringify({ displayName: 'Alex' }),
      headers: { 'content-type': 'application/json' },
      key: 'used',
    });
    expect((await upload(sam, sam, JPEG, 'used')).status).toBe(409);
  });

  it('refuses a photo too heavy (413) and a file that is not an image (415)', async () => {
    const { store, upload, join } = boot();
    const sam = await join('Sam');
    const heavy = new Uint8Array(RULES.avatarMaxBytes + 1);
    heavy.set(JPEG);
    expect((await upload(sam, sam, heavy)).status).toBe(413);
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>');
    const refused = await upload(sam, sam, svg);
    expect(refused.status).toBe(415);
    expect(await refused.json()).toMatchObject({ error: { code: 'UNSUPPORTED_TYPE' } });
    expect((await upload(sam, sam, new Uint8Array())).status).toBe(415);
    expect(store.count()).toBe(1);
  });

  it('refuses without an identity (401) and on a colleague’s photo (403)', async () => {
    const { request, upload, join } = boot();
    const sam = await join('Sam');
    const alex = await join('Alex');
    expect((await upload(undefined, sam, JPEG)).status).toBe(401);
    expect((await upload(alex, sam, JPEG)).status).toBe(403);
    await upload(sam, sam, JPEG);
    expect((await request('DELETE', `/members/${sam}/avatar`)).status).toBe(401);
    expect((await request('DELETE', `/members/${sam}/avatar`, { as: alex })).status).toBe(403);
    expect((await request('GET', `/members/${sam}/avatar`)).status).toBe(200);
  });

  it('removes my photo: back to the initials, and the bytes are erased', async () => {
    const { store, request, upload, join } = boot();
    const sam = await join('Sam');
    await upload(sam, sam, JPEG);
    const removed = await request('DELETE', `/members/${sam}/avatar`, { as: sam });
    expect(removed.status).toBe(200);
    expect(((await removed.json()) as MemberView).avatar).toBeNull();
    expect((await request('GET', `/members/${sam}/avatar`)).status).toBe(404);
    expect(store.avatars.get(hashOf(JPEG))).toBeNull();
    // Removing again changes nothing.
    const before = store.count();
    expect((await request('DELETE', `/members/${sam}/avatar`, { as: sam })).status).toBe(200);
    expect(store.count()).toBe(before);
  });

  it('erases the replaced photo but keeps one a colleague still shows', async () => {
    const { store, upload, join } = boot();
    const sam = await join('Sam');
    const alex = await join('Alex');
    await upload(sam, sam, JPEG);
    await upload(alex, alex, JPEG);
    await upload(sam, sam, PNG);
    expect(store.avatars.get(hashOf(JPEG))).not.toBeNull();
    await upload(alex, alex, PNG);
    expect(store.avatars.get(hashOf(JPEG))).toBeNull();
    expect(store.avatars.get(hashOf(PNG))).not.toBeNull();
  });

  it('keeps the photo across a restart, and 404s a member without one', async () => {
    const first = boot();
    const sam = await first.join('Sam');
    const alex = await first.join('Alex');
    await first.upload(sam, sam, JPEG);
    first.store.close();

    const { request } = boot();
    const photo = await request('GET', `/members/${sam}/avatar`);
    expect(new Uint8Array(await photo.arrayBuffer())).toEqual(JPEG);
    expect((await request('GET', `/members/${alex}/avatar`)).status).toBe(404);
    expect((await request('GET', '/members/nobody/avatar')).status).toBe(404);
  });

  it('falls back when the log points to a photo that is not stored (restored backup)', async () => {
    const first = boot();
    const sam = await first.join('Sam');
    await first.upload(sam, sam, JPEG);
    const events = first.store.readAll();
    first.store.close();

    // A restore replays the log only: photos are not part of the backups (docs/adr/0007).
    dbPath = pathJoin(dir, 'restored.sqlite');
    const restored = boot();
    restored.store.append(events);
    const { request } = boot();
    const members = (await (await request('GET', '/members')).json()) as MemberView[];
    expect(members[0]?.avatar).toBe(hashOf(JPEG));
    expect((await request('GET', `/members/${sam}/avatar`)).status).toBe(404);
  });

  it('leaves the photos out of a backup copy, keeping every event (docs/adr/0007)', async () => {
    const { store, upload, join } = boot();
    const sam = await join('Sam');
    await upload(sam, sam, JPEG);
    const copyPath = pathJoin(dir, 'backup.sqlite');
    store.backupTo(copyPath);
    expect(store.avatars.get(hashOf(JPEG))).not.toBeNull();
    const copy = new DatabaseSync(copyPath);
    const [photos] = copy.prepare('SELECT COUNT(*) AS n FROM avatars').all();
    const [events] = copy.prepare('SELECT COUNT(*) AS n FROM events').all();
    copy.close();
    expect(Number(photos?.n)).toBe(0);
    expect(Number(events?.n)).toBe(store.count());
  });

  it('refuses a body far over the limit before reading it all', async () => {
    const { upload, join } = boot();
    const sam = await join('Sam');
    const heavy = new Uint8Array(RULES.avatarMaxBytes * 2);
    heavy.set(JPEG);
    expect((await upload(sam, sam, heavy)).status).toBe(413);
  });
});
