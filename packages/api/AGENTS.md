# packages/api

Hono on Node 24, run directly from TypeScript (no build). Storage: `node:sqlite`.

- `eventStore.ts` — `EventStore` contract + SQLite implementation. The schema is plain SQLite so it
  also runs on Cloudflare D1. Triggers forbid UPDATE/DELETE on `events`: never remove them.
  WAL + `synchronous = FULL` so a committed bâton survives a crash.
- `service.ts` — `execute()`: idempotency check → decide → append → apply. Synchronous on purpose:
  commands never interleave. A failed append never reaches the in-memory state.
- `app.ts` — routes under `/api`, domain error codes mapped to HTTP statuses. Serves the built web
  app when `WEB_DIST` is set.
- `identity.ts` — local mode: `X-Member-Id` header, no authentication. The hosting decision will add
  a resolver that validates a real token; routes do not change.
- `cli/` — `seed` (empty database only), `backup` (SQLite copy + NDJSON, verified), `restore`
  (never overwrites an existing database).

Env: `PORT` (8787), `HOST` (127.0.0.1), `DATABASE_PATH` (data/batonator.sqlite), `BACKUP_DIR`
(backups), `WEB_DIST` (unset in dev).

Tests: `*.int.test.ts` run the real app on a temp SQLite file (`npm run test:int`). Cover every new
route, every new status code, and anything touching persistence (restart, rollback, triggers).
