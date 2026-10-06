# 0001 — The event log is the source of truth

- Status: accepted
- Date: 2026-10-06

## Context

The one requirement that must never fail: **never lose the count**. Counts are also contested by
nature (undo, future Tribunal, amnesty), and the Rewind needs the full history.

## Decision

Every change is an immutable event appended to a single `events` table. Counts, ratings,
rankings and recaps are projections computed by replaying the log (`replay()`), kept in memory
by the API and updated by `apply()` after each persisted event.

- UPDATE and DELETE on `events` are refused by SQLite triggers.
- Undoing is an event (`BatonUndone`) that references the original.
- Event shapes are versioned (`schemaVersion`); old events must replay forever.
- Writes carry an idempotency key, stored with the event.

## Consequences

- Any count can be explained and rebuilt; a backup is just the log (NDJSON).
- Property tests check that replay equals the live state and that counts only drop through undo.
- Reading the whole log at startup is fine at this scale (thousands of events). If it ever is not,
  add snapshots of the projection, never remove events.
