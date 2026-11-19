# Batonator — instructions for coding agents

Batonator is the dev team's tally board of bad jokes. When someone tells a bad joke, a teammate gives
them a **bâton** (a tally mark). Teammates rate the joke from 1 (worst) to 5 (best), and the worst
and the best jokes make two **Top 10**s. UI copy is French; code, comments and commit messages are English.

The one promise of this app: **never lose the count.** Read the invariants before changing anything.

## Invariants (never break these)

1. **The event log is the only source of truth.** Every change is a new event appended to `events`.
   Counts, ratings and rankings are projections rebuilt by replaying the log.
2. **Never update or delete an event.** SQLite triggers refuse it; do not drop or work around them.
   Undoing something is a new event (`BatonUndone` references the original).
3. **Never change the meaning of an existing event type.** Add a new type, or bump `schemaVersion`
   and keep reading the old shape. Old events must replay forever.
4. **The domain is pure.** `packages/domain` has no I/O, no `Date.now()`, no `Math.random()`:
   time and ids come from `CommandContext`. ESLint enforces it.
5. **Identity comes from the server side** (`IdentityResolver`), never from a request body.
6. **Every write goes through a command** (`decide → persist → apply` in `BatonatorService`), and
   client writes send an `Idempotency-Key` so retries never create a second bâton.
7. **A count only goes down through a recorded undo/annulment.** Property tests check this.

## Commands

| Command                                                 | What it does                                                                                                             |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `npm install`                                           | Install all workspaces (Node ≥ 24, npm workspaces)                                                                       |
| `npm run dev`                                           | API on :8787 (watch) + web on :5173 (Vite, proxies `/api`)                                                               |
| `npm run seed`                                          | Fill an **empty** dev database with a fictional team (refuses otherwise)                                                 |
| `npm test`                                              | Unit tests: domain + web components                                                                                      |
| `npm run test:coverage`                                 | Domain tests with coverage thresholds (95 % lines)                                                                       |
| `npm run test:int`                                      | API integration tests on a real SQLite file                                                                              |
| `npm run e2e`                                           | Playwright on the built app, Chromium desktop + mobile, axe a11y. `PLAYWRIGHT_CHANNEL=chrome` reuses an installed Chrome |
| `npm run e2e:all`                                       | Same on every project: Chromium, Firefox, WebKit (Safari), desktop and mobile. Needs `npx playwright install` once       |
| `npm run lint` / `npm run typecheck` / `npm run format` | Static checks                                                                                                            |
| `npm run verify`                                        | **Everything above. Run it before saying a task is done.**                                                               |
| `npm run backup` / `npm run restore -- <file>`          | Snapshot the log / rebuild a database from a snapshot                                                                    |
| `docker compose up -d --build`                          | Run the app at http://localhost:8080 with a persistent volume                                                            |
| `npm run smoke -w @batonator/worker`                    | After `npm run build`: the app on the real Cloudflare Workers runtime (wrangler dev, local, no account)                  |
| `npm run screenshots`                                   | Regenerate `docs/screenshots/` for the README from fictional demo data (`PLAYWRIGHT_CHANNEL=chrome` to reuse Chrome)     |

## Map

```
packages/domain   pure TS: events.ts (event types), commands.ts (rules → events),
                  state.ts (projection, apply/replay), members/queries/ratings/starViews.ts (read models,
                  scoring), rules.ts
packages/api      Hono server: sqlEventStore.ts (portable, append-only), service.ts (decide→persist→apply),
                  app.ts + routes/ (one file per group), identity.ts (local identity), cli/ (seed, backup, restore)
packages/web      React 19 + Vite + TanStack Query: components/, api.ts, router.ts (hash routes)
packages/worker   Cloudflare: Worker + Durable Object (SQLite) running the same api, behind Access
e2e/              Playwright specs, run against the built app on a fresh database
docs/adr/         Decisions and why. Do not reopen a decided ADR without being asked.
docs/glossary.md  Game vocabulary (bâton, Pourritude, Tonnage, Tribunal…)
```

Node runs the API's TypeScript directly (type stripping): use only erasable syntax (no `enum`,
no parameter properties, no namespaces) and write relative imports with the `.ts` extension in
`domain` and `api`.

## Definition of done

- A failing test was written first for any rule or bug; the bug fix keeps its reproduction test.
- New rule → unit test in `domain`. New route → integration test in `api`. New screen or flow → e2e.
- New event type → follow the `add-event` skill (`.claude/skills/add-event/SKILL.md`).
- `npm run verify` passes. Coverage thresholds are not lowered to make it pass.
- UI text is French, kind in tone ("On rit des blagues, pas des personnes").

## Do not

- Deploy, or touch any data outside this repo (hosting is not decided yet: see `docs/adr/0002`).
- Run `docker compose down -v`, delete `data/` or the Docker volume: that deletes the count.
- Disable, skip or weaken a test, a trigger or a lint rule to get green.
- Add authentication shortcuts that could reach production: local identity is `devIdentity` only.
- Add a dependency without saying why in the PR.
