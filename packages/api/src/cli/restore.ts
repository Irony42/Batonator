// Rebuilds a database from a backup (.ndjson or .sqlite). Never overwrites an existing
// database: move the damaged one aside first, so nothing is lost by mistake.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { board, replay, verifyLog, type DomainEvent } from '@batonator/domain';
import { loadConfig } from '../config.ts';
import { SqliteEventStore } from '../eventStore.ts';

const [source, ...rest] = process.argv.slice(2);
const toIndex = rest.indexOf('--to');
const target = resolve(
  toIndex >= 0 && rest[toIndex + 1] ? rest[toIndex + 1]! : loadConfig().databasePath,
);

if (!source) {
  console.error('Usage: npm run restore -- <backup.ndjson|backup.sqlite> [--to <database.sqlite>]');
  process.exit(2);
}
if (existsSync(target)) {
  console.error(`Refusing to overwrite ${target}. Move it aside, then run the restore again.`);
  process.exit(1);
}

const events = readEvents(resolve(source));
const [problem] = verifyLog(events);
if (problem) {
  console.error(`Backup rejected, nothing written: ${problem}`);
  process.exit(1);
}
const state = replay(events);
const store = new SqliteEventStore(target);
try {
  store.append(events);
} finally {
  store.close();
}

console.log(`Restored ${events.length} events into ${target}`);
for (const row of board(state)) console.log(`  ${row.member.displayName}: ${row.received}`);

function readEvents(path: string): DomainEvent[] {
  if (path.endsWith('.sqlite')) {
    const backup = new SqliteEventStore(path);
    try {
      return backup.readAll();
    } finally {
      backup.close();
    }
  }
  return readFileSync(path, 'utf8')
    .split('\n')
    .filter((line) => line.trim())
    .map((line) => JSON.parse(line) as DomainEvent);
}
