# 0005 — Signed-in accounts are linked to members by an event

- Status: accepted
- Date: 2026-10-13

## Context

Hosting moves to Cloudflare, behind Cloudflare Access (ADR 0002 anticipated it). Access tells the
app who signed in: a stable account id and an email. Members already exist in the log (local
version) and must keep their history.

## Decision

- A new event `MemberLinked { memberId, accountId, email }` ties an account to a member, for good:
  one account per member, one member per account.
- On first sign-in, the newcomer either claims an existing member that nobody has claimed yet
  ("C'est moi", `POST /api/me/link`) or joins under a new name (`POST /api/me/join`, which
  appends `MemberJoined` + `MemberLinked`).
- The API reads the account through an `AccountReader`. In production it is the header the
  Cloudflare Worker sets after Access authenticated the user; the Worker always overwrites it,
  and the Durable Object is not reachable from the Internet.
- `accountId` (the provider's stable id), not the email, identifies the account: emails change.
- In signed-in mode, open sign-ups (`POST /api/members`) are refused and the local-mode
  `x-member-id` header is ignored.

## Consequences

- Who may enter is decided by the Access policy (list of team emails), not by the app.
- A wrong claim can only be fixed by a later corrective event (to be designed if it ever happens):
  the log stays append-only.
- The Node server keeps the local mode; `IDENTITY_MODE=trusted-header` exists for tests and is
  refused on a non-loopback address.
