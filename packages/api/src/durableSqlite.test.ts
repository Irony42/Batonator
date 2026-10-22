import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import type { DomainEvent } from '@batonator/domain';
import { SqlAvatarStore } from './avatarStore.ts';
import { durableSqlite, type DurableStorageLike } from './durableSqlite.ts';
import { SqlEventStore } from './sqlEventStore.ts';

/**
 * Stand-in for a Durable Object's storage, on node:sqlite, with its documented rules: one
 * statement per exec, no BEGIN/COMMIT (transactionSync instead), cursor with toArray().
 * The real runtime is exercised by the Worker smoke test (packages/worker).
 */
function fakeDurableStorage(): DurableStorageLike & { raw: DatabaseSync } {
  const raw = new DatabaseSync(':memory:');
  return {
    raw,
    sql: {
      exec(query, ...bindings) {
        if (/^\s*(BEGIN|COMMIT|ROLLBACK|SAVEPOINT)/i.test(query)) {
          throw new Error('Use transactionSync() instead');
        }
        const statement = raw.prepare(query);
        // Like the runtime: BLOBs go in and come out as ArrayBuffer.
        const params = bindings.map((b) => (b instanceof ArrayBuffer ? new Uint8Array(b) : b));
        const rows = /^\s*SELECT/i.test(query)
          ? statement.all(...params).map(blobsAsArrayBuffers)
          : (statement.run(...params), []);
        return { toArray: () => rows as Record<string, unknown>[] };
      },
    },
    transactionSync(fn) {
      raw.exec('SAVEPOINT tx');
      try {
        const result = fn();
        raw.exec('RELEASE tx');
        return result;
      } catch (error) {
        raw.exec('ROLLBACK TO tx');
        raw.exec('RELEASE tx');
        throw error;
      }
    },
  };
}

function blobsAsArrayBuffers(row: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(row).map(([key, value]) => [
      key,
      value instanceof Uint8Array ? new Uint8Array(value).buffer : value,
    ]),
  );
}

const joined = (n: number): DomainEvent => ({
  eventId: `e${n}`,
  type: 'MemberJoined',
  schemaVersion: 1,
  occurredAt: '2026-10-13T09:00:00.000Z',
  actorId: `m${n}`,
  data: { memberId: `m${n}`, displayName: `Membre ${n}` },
});

describe('event store on a Durable Object', () => {
  it('appends, reads back in order and finds by idempotency key', () => {
    const store = new SqlEventStore(durableSqlite(fakeDurableStorage()));
    store.append([joined(1)], 'key-1');
    store.append([joined(2), joined(3)]);
    expect(store.readAll().map((e) => e.eventId)).toEqual(['e1', 'e2', 'e3']);
    expect(store.findByIdempotencyKey('key-1').map((e) => e.eventId)).toEqual(['e1']);
    expect(store.findByIdempotencyKey('nope')).toEqual([]);
    expect(store.count()).toBe(3);
  });

  it('keeps a batch all or nothing', () => {
    const store = new SqlEventStore(durableSqlite(fakeDurableStorage()));
    store.append([joined(1)]);
    expect(() => store.append([joined(2), joined(1)])).toThrow();
    expect(store.count()).toBe(1);
  });

  it('refuses to update or delete an event', () => {
    const storage = fakeDurableStorage();
    const store = new SqlEventStore(durableSqlite(storage));
    store.append([joined(1)]);
    expect(() => storage.raw.exec("UPDATE events SET data = '{}'")).toThrow(/append-only/);
    expect(() => storage.raw.exec('DELETE FROM events')).toThrow(/append-only/);
  });

  it('opens an existing database without touching its events', () => {
    const storage = fakeDurableStorage();
    new SqlEventStore(durableSqlite(storage)).append([joined(1)]);
    expect(new SqlEventStore(durableSqlite(storage)).readAll()).toHaveLength(1);
  });
});

describe('profile photos on a Durable Object (#72)', () => {
  it('stores bytes, reads them back the same, and erases the photos nobody shows', () => {
    const avatars = new SqlAvatarStore(durableSqlite(fakeDurableStorage()));
    const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0x00, 0x42]);
    avatars.put('a'.repeat(64), 'image/jpeg', bytes.subarray(0, 4));
    avatars.put('b'.repeat(64), 'image/png', bytes);
    avatars.put('a'.repeat(64), 'image/png', bytes); // same hash: kept as first saved
    expect(avatars.get('a'.repeat(64))).toEqual({
      contentType: 'image/jpeg',
      bytes: new Uint8Array([0xff, 0xd8, 0xff, 0x00]),
    });
    avatars.prune(new Set(['b'.repeat(64)]));
    expect(avatars.get('a'.repeat(64))).toBeNull();
    expect(avatars.get('b'.repeat(64))?.bytes).toEqual(bytes);
  });
});
