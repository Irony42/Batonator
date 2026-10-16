---
name: add-event
description: Add a new event type to Batonator end to end (domain type, command, projection, replay, API, tests) without breaking the append-only log. Use whenever a feature needs to record something new (contest, badge, amnesty, season…), or when changing what an existing event means.
---

# Add an event type

The log is forever: old events must still replay after your change. Work in this order.

1. **Name it in the past tense** for what happened (`ContestOpened`, `BadgeAwarded`). Never reuse or
   rename an existing type. To change an existing event's shape, bump `schemaVersion` and make
   `apply()` read both shapes.
2. **Write the failing tests first** (or ask the `test-writer` subagent):
   - `packages/domain/src/commands.test.ts`: the command accepts the valid case and refuses each
     rule violation with the right `DomainErrorCode` and a French message.
   - `packages/domain/src/queries.test.ts`: the read model shows the effect.
   - `packages/domain/src/properties.test.ts`: add the new command to the random `op` generator so
     replay = live state keeps being checked with it. A test fails until every event type shows up.
3. **Domain**:
   - `events.ts`: add the type to the `DomainEvent` union and to `EVENT_TYPE_NAMES` (the
     compiler refuses to build until it is there: the store could not read it back otherwise).
   - `commands.ts`: a function `(state, actorId, input, ctx) → Result<DomainEvent[]>`. Use
     `ctx.now` and `ctx.newId`, nothing else impure. Put limits in `rules.ts`.
   - `state.ts`: a `case` in `apply()`. It must never throw for an event a command produced.
   - `queries.ts` (or `ratings.ts`, `starViews.ts`, `members.ts`): expose the effect in a read
     model (plain JSON, no `Map`).
4. **API** (`packages/api/src/app.ts`): a route that resolves the identity, parses the body with
   zod, calls `service.execute(...)` with the request's `Idempotency-Key` for creations, and returns
   a read model. Add the case to `app.int.test.ts`, including the error statuses.
5. **Web**: call it through `api.ts`, never `fetch` directly. Add an e2e spec if it is a user flow.
6. **Check durability**: ask the `durability-reviewer` subagent to review the diff.
7. `npm run verify`.

Never write a migration that updates or deletes rows of `events`. If you need to fix bad data,
append a correcting event.
