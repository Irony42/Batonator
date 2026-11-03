# packages/domain

Pure TypeScript: the game rules. No I/O, no clock, no randomness (ESLint enforces it).

- `events.ts` — event types. Append-only contract: never change an existing type's meaning.
- `commands.ts` — `(state, input, ctx) → Result<DomainEvent[]>`. All validation and rules live here.
  Error messages are French and shown to users as is.
- `state.ts` — `apply()` is the only place state changes; `replay()` rebuilds from the log.
  `apply` must accept every event a command produced, forever.
- Read models, plain JSON: `members.ts` (the team; `MemberView.avatar` is the photo hash or
  null), `queries.ts` (board, feed, joke view, member
  profile), `ratings.ts` (rating summary, visibility, Bayesian score, Top 10), `starViews.ts` (stars).
  Ratings stay hidden until the viewer voted (`canSeeRatingsOf`): keep that rule in every new read model.
  Only exception: the Rewind (`rewind.ts`), a deliberate reveal (docs/adr/0004).
  A secret joke (`hidden`, docs/adr/0008) is read only by its author, giver and witnesses
  (`canReadJoke`: `quote`/`context` are null for anyone else), nobody rates it and it stays out of
  the Top 10 and the Rewind's joke slides: keep that rule in every new read model.
  `rewindCard.ts` is the share card: an allow-list of fields, only the sharer's own name.
- `stats.ts`, `calendar.ts`, `rewind.ts`, `exports.ts` — derived views; `time.ts` converts to Paris time.
- `rules.ts` — every limit and window as a named constant. Change product rules here.

Tests: `*.test.ts` next to the code, `testing.ts` gives a fake clock and ids.
`properties.test.ts` (fast-check) checks replay = live state and that counts only drop through undo.
Run `npm run test:coverage -w @batonator/domain` (thresholds: 95 % lines/statements/functions, 90 % branches).
