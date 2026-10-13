import type { SqlDatabase, SqlValue } from './sqlEventStore.ts';

/**
 * The part of a Durable Object's storage the event store uses (`ctx.storage`). Typed here
 * structurally so the API package does not depend on the Workers runtime types.
 */
export interface DurableStorageLike {
  sql: { exec(query: string, ...bindings: SqlValue[]): { toArray(): Record<string, unknown>[] } };
  transactionSync<T>(fn: () => T): T;
}

/** A Durable Object's embedded SQLite as a SqlDatabase. Its SQL API is synchronous. */
export function durableSqlite(storage: DurableStorageLike): SqlDatabase {
  return {
    script: (sql) => {
      storage.sql.exec(sql);
    },
    all: (sql, ...params) => storage.sql.exec(sql, ...params).toArray(),
    run: (sql, ...params) => {
      storage.sql.exec(sql, ...params);
    },
    // BEGIN/COMMIT are not allowed in a Durable Object: transactionSync is the way.
    transaction: (fn) => storage.transactionSync(fn),
  };
}
