// Checks an NDJSON backup before it is kept: it must replay cleanly (verifyLog) and hold at least
// `--min-events` events (the previous backup's count, so a sudden drop fails loudly).
// Usage: node scripts/verify-backup.ts <events.ndjson> [--min-events N]
import { readFileSync } from 'node:fs';
import { board, replay, verifyLog, type DomainEvent } from '@batonator/domain';

const [file, ...rest] = process.argv.slice(2);
const minIndex = rest.indexOf('--min-events');
const minEvents = minIndex >= 0 ? Number(rest[minIndex + 1]) : 1;

if (!file) {
  console.error('Usage: node scripts/verify-backup.ts <events.ndjson> [--min-events N]');
  process.exit(2);
}

const events = readFileSync(file, 'utf8')
  .split('\n')
  .filter((line) => line.trim())
  .map((line) => JSON.parse(line) as DomainEvent);

const [problem] = verifyLog(events);
if (problem) {
  console.error(`Backup rejected: ${problem}`);
  process.exit(1);
}
if (events.length < minEvents) {
  console.error(`Backup rejected: ${events.length} events, expected at least ${minEvents}.`);
  process.exit(1);
}

const state = replay(events);
const total = board(state).reduce((sum, row) => sum + row.received, 0);
console.log(`Backup OK: ${events.length} events, ${state.members.size} members, ${total} bâtons.`);
