// Profile photos (#72), outside the event log: the log only holds their SHA-256 (docs/adr/0007).
// Same SQLite database as the events, through the portable SqlDatabase adapter.
import type { SqlDatabase } from './sqlEventStore.ts';

export interface StoredAvatar {
  contentType: string;
  bytes: Uint8Array<ArrayBuffer>;
}

/** Photos by content hash. Only the photos members currently show are kept. */
export interface AvatarStore {
  /** Saves a photo under its hash. Saving the same photo again changes nothing. */
  put(hash: string, contentType: string, bytes: Uint8Array): void;
  get(hash: string): StoredAvatar | null;
  /** Erases every photo not in `keep`: replaced and removed photos are really gone. */
  prune(keep: ReadonlySet<string>): void;
}

const SCHEMA = `CREATE TABLE IF NOT EXISTS avatars (
  hash         TEXT PRIMARY KEY,
  content_type TEXT NOT NULL,
  bytes        BLOB NOT NULL
)`;

export class SqlAvatarStore implements AvatarStore {
  private readonly db: SqlDatabase;

  constructor(db: SqlDatabase) {
    this.db = db;
    this.db.script(SCHEMA);
  }

  put(hash: string, contentType: string, bytes: Uint8Array): void {
    this.db.run(
      'INSERT OR IGNORE INTO avatars (hash, content_type, bytes) VALUES (?, ?, ?)',
      hash,
      contentType,
      bytes,
    );
  }

  get(hash: string): StoredAvatar | null {
    const [row] = this.db.all('SELECT content_type, bytes FROM avatars WHERE hash = ?', hash);
    if (!row) return null;
    // node:sqlite returns a Uint8Array, a Durable Object an ArrayBuffer.
    const bytes =
      row.bytes instanceof Uint8Array
        ? (row.bytes as Uint8Array<ArrayBuffer>)
        : new Uint8Array(row.bytes as ArrayBuffer);
    return { contentType: String(row.content_type), bytes };
  }

  prune(keep: ReadonlySet<string>): void {
    // One DELETE per photo: a Durable Object caps the number of bound parameters.
    for (const row of this.db.all('SELECT hash FROM avatars')) {
      const hash = String(row.hash);
      if (!keep.has(hash)) this.db.run('DELETE FROM avatars WHERE hash = ?', hash);
    }
  }
}
