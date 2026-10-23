// Portable event storage: plain SQLite, no Node API. Runs on node:sqlite (local, Docker)
// and on a Cloudflare Durable Object, through the tiny SqlDatabase adapter each provides.
import { EVENT_TYPES, type DomainEvent } from '@batonator/domain';

/** Append-only event storage: all the rest of the API relies on this contract. */
export interface EventStore {
  /** All events in append order. */
  readAll(): DomainEvent[];
  /** Appends atomically. The idempotency key, if any, is attached to the first event. */
  append(events: DomainEvent[], idempotencyKey?: string): void;
  /** Events previously appended with this key (empty if none). */
  findByIdempotencyKey(key: string): DomainEvent[];
  count(): number;
}

/** Uint8Array: a BLOB (profile photos, avatarStore.ts). */
export type SqlValue = string | number | null | Uint8Array;

/** The few synchronous SQLite operations the store needs. */
export interface SqlDatabase {
  /** Runs one statement without parameters (schema). */
  script(sql: string): void;
  all(sql: string, ...params: SqlValue[]): Record<string, unknown>[];
  run(sql: string, ...params: SqlValue[]): void;
  /** Runs `fn` atomically: everything or nothing. */
  transaction(fn: () => void): void;
}

/** One statement per entry: a Durable Object runs one statement per call. */
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS events (
    seq             INTEGER PRIMARY KEY AUTOINCREMENT,
    event_id        TEXT    NOT NULL UNIQUE,
    type            TEXT    NOT NULL,
    schema_version  INTEGER NOT NULL,
    occurred_at     TEXT    NOT NULL,
    actor_id        TEXT    NOT NULL,
    data            TEXT    NOT NULL,
    idempotency_key TEXT    UNIQUE
  )`,
  // The database itself refuses to rewrite history.
  `CREATE TRIGGER IF NOT EXISTS events_no_update BEFORE UPDATE ON events
   BEGIN SELECT RAISE(ABORT, 'events are append-only'); END`,
  `CREATE TRIGGER IF NOT EXISTS events_no_delete BEFORE DELETE ON events
   BEGIN SELECT RAISE(ABORT, 'events are append-only'); END`,
];

const COLUMNS = 'event_id, type, schema_version, occurred_at, actor_id, data';

export class SqlEventStore implements EventStore {
  private readonly db: SqlDatabase;

  constructor(db: SqlDatabase) {
    this.db = db;
    for (const statement of SCHEMA) this.db.script(statement);
  }

  readAll(): DomainEvent[] {
    return this.db.all(`SELECT ${COLUMNS} FROM events ORDER BY seq`).map(toEvent);
  }

  append(events: DomainEvent[], idempotencyKey?: string): void {
    if (events.length === 0) return;
    this.db.transaction(() => {
      events.forEach((event, index) => {
        this.db.run(
          `INSERT INTO events (${COLUMNS}, idempotency_key) VALUES (?, ?, ?, ?, ?, ?, ?)`,
          event.eventId,
          event.type,
          event.schemaVersion,
          event.occurredAt,
          event.actorId,
          JSON.stringify(event.data),
          index === 0 ? (idempotencyKey ?? null) : null,
        );
      });
    });
  }

  findByIdempotencyKey(key: string): DomainEvent[] {
    return this.db
      .all(`SELECT ${COLUMNS} FROM events WHERE idempotency_key = ?`, key)
      .map(toEvent)
      .slice(0, 1);
  }

  count(): number {
    const [row] = this.db.all('SELECT COUNT(*) AS n FROM events');
    return Number(row?.n ?? 0);
  }
}

function toEvent(row: Record<string, unknown>): DomainEvent {
  const type = String(row.type);
  if (!(EVENT_TYPES as readonly string[]).includes(type)) {
    throw new Error(`Unknown event type in store: ${type}`);
  }
  return {
    eventId: String(row.event_id),
    type,
    schemaVersion: Number(row.schema_version),
    occurredAt: String(row.occurred_at),
    actorId: String(row.actor_id),
    data: JSON.parse(String(row.data)),
  } as DomainEvent;
}
