# 0003 — SQLite through `node:sqlite`, TypeScript run directly by Node

- Status: accepted
- Date: 2026-10-06

## Decision

- Storage: SQLite with Node's built-in `node:sqlite`. No native module to compile, works the same
  on Windows, in Docker (Alpine) and in CI. The schema is plain SQLite, portable to Cloudflare D1.
- Durability settings: WAL journal, `synchronous = FULL`, one `BEGIN IMMEDIATE` transaction per
  command.
- The API runs its TypeScript directly with Node 24 type stripping: no build step for the server,
  hence erasable syntax only and `.ts` extensions in relative imports.

## Consequences

- One process owns the database; the CLI tools (backup, restore) open it safely alongside thanks
  to WAL.
- If the AWS option is chosen, a DynamoDB `EventStore` will be written; the SQLite one stays for
  local development and tests.
