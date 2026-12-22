# 0006 — Hosting on Cloudflare: Worker, Durable Object, Access

- Status: accepted
- Date: 2026-10-13
- Supersedes the hosting question left open by ADR 0002.

## Decision

- One Cloudflare Worker serves the built web app as static assets and runs `/api/*`.
- One Durable Object (`Board`, SQLite-backed) holds the event log and the in-memory projection,
  with the same service and routes as the Node server (`SqlEventStore` + `durableSqlite`).
- Cloudflare Access protects every hostname of the Worker; the Worker refuses API requests that
  did not go through Access and forwards the identity to the Durable Object (ADR 0005).
- Deployment by CI only (`wrangler deploy` from `main` after every check), enabled by the
  `CLOUDFLARE_DEPLOY` repository variable. Credentials live in GitHub secrets, never in the repo.
- Off-Cloudflare backup every night: NDJSON export through an Access service token, verified
  (`verifyLog`, no shrink), encrypted with age, kept as release assets (35 days + monthly) of a
  separate private repository, so that this one can be public (amended 2026-12-22).
- Restore: deploy a new `BOARD_NAME` (new, empty board; the old one stays) and import the backup
  through `POST /api/admin/import`, for the service token only, which refuses any non-empty board.

## Consequences

- Free for fewer than 50 people; over the daily quotas requests fail, nothing is billed.
- The Node server and Docker image remain the local version and the test harness.
- Durable Object point-in-time recovery (30 days) exists but has no button yet: it cannot be
  exercised locally.
