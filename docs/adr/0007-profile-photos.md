# 0007 — Profile photos: a hash in the log, the bytes beside it

- Status: accepted
- Date: 2026-10-22
- Issue: #72

## Context

Each member may show a photo instead of the initials. The event log is the only source of truth
(ADR 0001) and must stay small and portable: it must not hold images. The app runs on Node
(node:sqlite) and on a Cloudflare Durable Object (ADR 0006), through the same `SqlDatabase`
adapter. Nothing may be fetched from a third party at display time (no Gravatar, no CDN).

## Decision

- Two events: `AvatarChanged { memberId, avatarHash }` and `AvatarRemoved { memberId }`. The
  hash is the SHA-256 of the image, computed by the server. The actor is always the member
  (identity from the server): nobody changes a colleague's photo, and there is no admin override.
- The bytes go in an `avatars` table (`hash`, `content_type`, `bytes`) of the **same** SQLite
  database, through `SqlDatabase` (`packages/api/src/avatarStore.ts`). It is a store of the
  photos shown now, not a log: a replaced or removed photo is erased (privacy: « Retirer ma
  photo » really removes it). The `events` table and its triggers do not change.
- Order of a change: bytes saved (`INSERT OR IGNORE`, content-addressed) → event appended →
  photos nobody shows erased. A failed append leaves at most an orphan, erased on the next change.
- The browser crops the photo square and reduces it to 256 × 256 JPEG (a few tens of KB), with
  no dependency. The server accepts at most 256 KiB and checks the real type by the first bytes
  (JPEG, PNG or WebP; SVG and the rest are refused).
- `MemberView.avatar` carries the hash; the image is served by `GET /api/members/:id/avatar`,
  ETag = hash, cached a year (`immutable`) when the URL carries `?v=<hash>`.
- Photos are **not** backed up: the `.sqlite` copy of `npm run backup` empties the `avatars`
  table, and `/api/export`, `npm run backup`/`restore`, the nightly backup and
  `/api/admin/import` handle the log only. After a restore, a photo whose bytes are missing falls
  back to the initials; its owner uploads it again.

## Alternatives

- **R2**: needs a payment method on the account even on the free plan, a binding, and a second
  store to back up. Overkill for about fifty 30 KB images.
- **KV**: eventually consistent, 1,000 writes a day on the free plan, no transaction with the log.
- **Images in the log** (base64 in the event): every replay, export and backup would carry them,
  and a removed photo could never be erased.

## Consequences

- One database, one transaction model, both runtimes; the Worker smoke test checks the BLOB
  round trip on the real runtime.
- Losing photos in a restore is accepted: they are decoration, the count is not affected.
- A browser that already showed a photo keeps it in its cache under its `?v=<hash>` URL; no
  page links to that URL once the photo is replaced or removed.
- Old `AvatarChanged` events keep their hash forever, but the bytes behind it are gone once the
  photo is replaced or removed.
