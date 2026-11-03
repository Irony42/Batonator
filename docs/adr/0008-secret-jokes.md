# 0008 — Secret jokes: hidden, never erased

- Status: accepted
- Date: 2026-11-03
- Issue: #83

## Context

Some jokes are too borderline for the whole team to read. The bâton must still count (« never
lose the count »), and the event log is append-only (ADR 0001): an event is never updated or
deleted, and every backup is the log.

## Decision

- Two events: `JokeHidden { batonId }` and `JokeRevealed { batonId }`. Only the author of the
  joke or the member who gave the bâton may emit them; either may lift a secret the other set.
  « Secret défense » ticked in the give form appends `BatonGiven` then `JokeHidden` in one
  command. `BatonGiven` does not change.
- Who hid a joke is in the log (`actorId`) but never shown.
- A secret joke is read by its author, its giver and its witnesses (`canReadJoke`). Everyone
  else gets `quote: null` (and `context: null`) in every read model, and the label « Blague
  classée secret défense 🤐 » in the CSV export.
- Nobody rates a secret joke. The ratings given before stay in the log but count nowhere while
  it is secret: no average, no Top 10, no joke slide in the Rewind, not in a member's average
  given. The bâton itself counts everywhere (board, stats, calendar, Rewind counters).
  Revealed, the joke comes back; it can be rated again within its 30 days.
- No Teams announcement for a joke that is secret when its undo window ends.
- `GET /api/export` (the full NDJSON log) is served to the backup service only (an Access
  service token, marked by the Worker with `x-batonator-service`). A member gets 403. Local mode,
  which has no authentication (ADR 0002), keeps it open.

## Consequences

- **Hiding is not erasing.** The text stays in `BatonGiven`, in the log, in the nightly backups
  (kept 35 days, the 1st of each month for good) and in any CSV downloaded before. Whoever holds
  the backup key reads it.
- A Rewind is computed on read: hiding an old joke takes it out of a past Rewind.
- If a joke ever has to be truly erased, the options are crypto-shredding (new jokes only, keys
  outside the log, backups no longer self-contained) or a sanctioned purge of the log and of every
  backup. Both reopen ADR 0001 and need their own ADR. Not needed for now (decided on #83).
