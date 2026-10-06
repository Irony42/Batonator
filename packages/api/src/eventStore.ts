import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { EVENT_TYPES, type DomainEvent } from '@batonator/domain';

/**
 * Append-only event storage. Swap the implementation (D1, DynamoDB) when hosting is decided;
 * the contract below is all the rest of the API relies on.
 */
export interface EventStore {
  /** All events in append order. */
  readAll(): DomainEvent[];
  /** Appends atomically. The idempotency key, if any, is attached to the first event. */
  append(events: DomainEvent[], idempotencyKey?: string): void;
  /** Events previously appended with this key (empty if none). */
  findByIdempotencyKey(key: string): DomainEvent[];
  count(): number;
  /** Consistent copy of the database file, safe while the app runs. */
  backupTo(path: string): void;
  close(): void;
}

// Same SQL runs on Cloudflare D1 (SQLite), keep it portable.
const SCHEMA = `
CREATE TABLE IF NOT EXISTS events (
  seq             INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id        TEXT    NOT NULL UNIQUE,
  type            TEXT    NOT NULL,
  schema_version  INTEGER NOT NULL,
  occurred_at     TEXT    NOT NULL,
  actor_id        TEXT    NOT NULL,
  data            TEXT    NOT NULL,
  idempotency_key TEXT    UNIQUE
);
CREATE TRIGGER IF NOT EXISTS events_no_update BEFORE UPDATE ON events
BEGIN SELECT RAISE(ABORT, 'events are append-only'); END;
CREATE TRIGGER IF NOT EXISTS events_no_delete BEFORE DELETE ON events
BEGIN SELECT RAISE(ABORT, 'events are append-only'); END;
`;

interface Row {
  event_id: string;
  type: string;
  schema_version: number;
  occurred_at: string;
  actor_id: string;
  data: string;
}

export class SqliteEventStore implements EventStore {
  private readonly db: DatabaseSync;

  constructor(path: string) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    // WAL + FULL sync: a committed bâton survives a crash or a container kill.
    this.db.exec(
      'PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA busy_timeout = 5000;',
    );
    this.db.exec(SCHEMA);
  }

  readAll(): DomainEvent[] {
    const rows = this.db
      .prepare(
        'SELECT event_id, type, schema_version, occurred_at, actor_id, data FROM events ORDER BY seq',
      )
      .all() as unknown as Row[];
    return rows.map(toEvent);
  }

  append(events: DomainEvent[], idempotencyKey?: string): void {
    if (events.length === 0) return;
    const insert = this.db.prepare(
      `INSERT INTO events (event_id, type, schema_version, occurred_at, actor_id, data, idempotency_key)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    );
    this.db.exec('BEGIN IMMEDIATE');
    try {
      events.forEach((event, index) => {
        insert.run(
          event.eventId,
          event.type,
          event.schemaVersion,
          event.occurredAt,
          event.actorId,
          JSON.stringify(event.data),
          index === 0 ? (idempotencyKey ?? null) : null,
        );
      });
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  findByIdempotencyKey(key: string): DomainEvent[] {
    const row = this.db
      .prepare(
        'SELECT event_id, type, schema_version, occurred_at, actor_id, data FROM events WHERE idempotency_key = ?',
      )
      .get(key) as unknown as Row | undefined;
    return row ? [toEvent(row)] : [];
  }

  count(): number {
    const row = this.db.prepare('SELECT COUNT(*) AS n FROM events').get() as { n: number };
    return Number(row.n);
  }

  backupTo(path: string): void {
    mkdirSync(dirname(path), { recursive: true });
    this.db.prepare('VACUUM INTO ?').run(path);
  }

  close(): void {
    if (this.db.isOpen) this.db.close();
  }
}

function toEvent(row: Row): DomainEvent {
  if (!(EVENT_TYPES as readonly string[]).includes(row.type)) {
    throw new Error(`Unknown event type in store: ${row.type}`);
  }
  return {
    eventId: row.event_id,
    type: row.type,
    schemaVersion: row.schema_version,
    occurredAt: row.occurred_at,
    actorId: row.actor_id,
    data: JSON.parse(row.data),
  } as DomainEvent;
}
