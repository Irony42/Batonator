import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it } from 'vitest';
import type { DomainEvent } from '@batonator/domain';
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
        const rows = /^\s*SELECT/i.test(query)
          ? statement.all(...bindings)
          : (statement.run(...bindings), []);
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
