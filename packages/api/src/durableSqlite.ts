import type { SqlDatabase, SqlValue } from './sqlEventStore.ts';

/**
 * The part of a Durable Object's storage the event store uses (`ctx.storage`). Typed here
 * structurally so the API package does not depend on the Workers runtime types.
 */
export interface DurableStorageLike {
  sql: {
    exec(
      query: string,
      ...bindings: (string | number | null | ArrayBuffer)[]
    ): { toArray(): Record<string, unknown>[] };
  };
  transactionSync<T>(fn: () => T): T;
}

/** A Durable Object's embedded SQLite as a SqlDatabase. Its SQL API is synchronous. */
export function durableSqlite(storage: DurableStorageLike): SqlDatabase {
  return {
    script: (sql) => {
      storage.sql.exec(sql);
    },
    all: (sql, ...params) => storage.sql.exec(sql, ...params.map(binding)).toArray(),
    run: (sql, ...params) => {
      storage.sql.exec(sql, ...params.map(binding));
    },
    // BEGIN/COMMIT are not allowed in a Durable Object: transactionSync is the way.
    transaction: (fn) => storage.transactionSync(fn),
  };
}

/** A Durable Object binds BLOBs as ArrayBuffer (and reads them back as ArrayBuffer). */
function binding(value: SqlValue): string | number | null | ArrayBuffer {
  if (!(value instanceof Uint8Array)) return value;
  return value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength) as ArrayBuffer;
}
