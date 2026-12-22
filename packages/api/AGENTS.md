# packages/api

Hono on Node 24, run directly from TypeScript (no build). Storage: `node:sqlite`.

- `sqlEventStore.ts` — `EventStore` contract + `SqlEventStore`, portable (no Node API): plain
  SQLite through a tiny `SqlDatabase` adapter. Triggers forbid UPDATE/DELETE on `events`: never
  remove them. One statement per schema entry (Durable Objects run one per call).
- `eventStore.ts` — `SqliteEventStore`: node:sqlite adapter, WAL + `synchronous = FULL` so a
  committed bâton survives a crash, `backupTo()` for the CLI.
- `avatarStore.ts` — profile photos (#72, ADR 0007): BLOBs in an `avatars` table of the same
  database, by SHA-256. Only the photos members show are kept (`prune`); not in backups.
  `routes/avatars.ts` checks the size (`RULES.avatarMaxBytes`, 413) and the real type by the
  first bytes (415), and only lets a member change their own photo (403).
- `durableSqlite.ts` — adapter for a Cloudflare Durable Object's storage (`transactionSync`).
- `service.ts` — `execute()`: idempotency check → decide → append → apply. Synchronous on purpose:
  commands never interleave. A failed append never reaches the in-memory state.
- `app.ts` — mounts the routes under `/api`. No Node API: it also runs in the Cloudflare Worker.
  `routes/` holds one group per file (members, batons, stars, insights, exports); `context.ts` gives
  them identity, body parsing, domain error codes → HTTP statuses and `created()`, which refuses an
  idempotency key replayed by another kind of request. `server.ts` adds the static web app when `WEB_DIST` is set.
- `identity.ts` — two modes. Local: `x-member-id` header, no authentication (`devIdentity`).
  Signed-in: an `AccountReader` gives `{ accountId, email }` (behind Cloudflare Access the Worker
  sets `x-batonator-account`); `MemberLinked` events map accounts to members (ADR 0005).
  `GET /api/me`, `POST /api/me/link`, `POST /api/me/join` handle the first sign-in.
- Secret défense (#83, ADR 0008): `POST /api/batons/:id/hide` and `/reveal`, author or giver only.
  `GET /api/export` (full log) is for the backup service only (`isBackupService`: the Worker's
  `x-batonator-service` mark; always allowed in local mode).
- `POST /api/admin/import` — one-time migration of a full NDJSON log into an EMPTY board
  (`service.importLog`, checked by `verifyLog` before any write). Never merges. For the backup
  service only, like the export.
- `cli/` — `seed` (empty database only), `backup` (SQLite copy + NDJSON, verified), `restore`
  (never overwrites an existing database).

Env: `PORT` (8787), `HOST` (127.0.0.1), `IDENTITY_MODE` (`dev`, or `trusted-header` for tests,
loopback only), `DATABASE_PATH` (data/batonator.sqlite), `BACKUP_DIR`
(backups), `WEB_DIST` (unset in dev).

Tests: `*.int.test.ts` run the real app on a temp SQLite file (`npm run test:int`). Cover every new
route, every new status code, and anything touching persistence (restart, rollback, triggers).
