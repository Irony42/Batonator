---
name: backup-restore
description: Snapshot Batonator's event log and rehearse a restore, locally, in Docker or on Cloudflare, without ever overwriting the live database. Use when asked to back up, restore, migrate data, recover a lost count, or run a restore drill.
---

# Backup and restore

## Snapshot

- Local: `npm run backup` → `backups/batonator-<stamp>.sqlite` and `.ndjson`, verified by replay.
- Docker: `docker compose exec app npm run backup -w @batonator/api` → files land in `./backups`.
- Over HTTP: `GET /api/export` returns the log as NDJSON (local mode, or the Access service token
  of the backup: members get 403, ADR 0008).

Profile photos are not in any backup (docs/adr/0007): after a restore, members show their
initials until they upload their photo again. The `.sqlite` copy empties the `avatars` table.

## Restore drill (safe, do it regularly)

1. Restore into a scratch file, never the live one:
   `npm run restore -- backups/<file>.ndjson --to data/drill.sqlite`
2. Compare the printed totals with the board of the running app.
3. Delete `data/drill.sqlite` yourself afterwards (ask the user first).

## Real restore

1. Stop the app (`docker compose stop`, never `down -v`).
2. **Move** the damaged database aside (never delete it): it may still hold events newer than
   the backup.
3. `npm run restore -- <backup> --to <database path>`; the script refuses to overwrite a file.
4. Start the app, check `/api/health` (event count) and the board.
5. If the damaged file still opens, export its events and compare: append any missing event
   only through a reviewed script that replays cleanly.

The restore script replays the whole log before writing: an inconsistent backup fails loudly.

## On Cloudflare

- Nightly encrypted backups: release `backups` of the private repository named by the `BACKUP_REPO`
  variable (`.github/workflows/backup.yml`), never of this one.
- Decrypt with the age key, then `node scripts/verify-backup.ts events.ndjson`.
- Restore without erasing anything: new `BOARD_NAME` in `packages/worker/wrangler.jsonc` (new,
  empty board; the old one stays), then `POST /api/admin/import` with the NDJSON. The import
  checks the whole log (`verifyLog`) and refuses any board that already has an event.
- Full procedure: `docs/deploy-cloudflare.md`, section 6.
