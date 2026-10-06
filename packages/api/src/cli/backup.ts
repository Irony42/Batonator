// Consistent snapshot of the event log: a SQLite copy + an NDJSON export, then a check that
// the copy replays to the same number of events. Safe while the server runs.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { replay } from '@batonator/domain';
import { loadConfig } from '../config.ts';
import { SqliteEventStore } from '../eventStore.ts';

const config = loadConfig();
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..+/, '').replace('T', '-');
const sqlitePath = join(config.backupDir, `batonator-${stamp}.sqlite`);
const ndjsonPath = join(config.backupDir, `batonator-${stamp}.ndjson`);

const store = new SqliteEventStore(config.databasePath);
try {
  store.backupTo(sqlitePath);
  const events = store.readAll();
  writeFileSync(
    ndjsonPath,
    events.map((e) => JSON.stringify(e)).join('\n') + (events.length ? '\n' : ''),
  );

  const copy = new SqliteEventStore(sqlitePath);
  const copied = copy.readAll();
  copy.close();
  const state = replay(copied);
  if (copied.length !== events.length || state.eventCount !== events.length) {
    throw new Error(
      `Backup check failed: ${copied.length} events in copy, ${events.length} expected`,
    );
  }
  console.log(`Backup OK: ${events.length} events, ${state.batons.size} bâtons`);
  console.log(`  ${sqlitePath}`);
  console.log(`  ${ndjsonPath}`);
} finally {
  store.close();
}
