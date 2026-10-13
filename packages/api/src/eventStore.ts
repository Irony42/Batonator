import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { SqlEventStore, type SqlDatabase, type SqlValue } from './sqlEventStore.ts';

export type { EventStore } from './sqlEventStore.ts';

/** node:sqlite as a SqlDatabase. */
function nodeSqlite(db: DatabaseSync): SqlDatabase {
  return {
    script: (sql) => db.exec(sql),
    all: (sql, ...params: SqlValue[]) =>
      db.prepare(sql).all(...params) as unknown as Record<string, unknown>[],
    run: (sql, ...params: SqlValue[]) => {
      db.prepare(sql).run(...params);
    },
    transaction: (fn) => {
      db.exec('BEGIN IMMEDIATE');
      try {
        fn();
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  };
}

/** The event store on a local SQLite file (local mode, Docker, CLI tools). */
export class SqliteEventStore extends SqlEventStore {
  private readonly file: DatabaseSync;

  constructor(path: string) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    const file = new DatabaseSync(path);
    // WAL + FULL sync: a committed bâton survives a crash or a container kill.
    file.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA busy_timeout = 5000;');
    super(nodeSqlite(file));
    this.file = file;
  }

  /** Consistent copy of the database file, safe while the app runs. */
  backupTo(path: string): void {
    mkdirSync(dirname(path), { recursive: true });
    this.file.prepare('VACUUM INTO ?').run(path);
  }

  close(): void {
    if (this.file.isOpen) this.file.close();
  }
}
