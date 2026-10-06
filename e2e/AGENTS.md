# e2e

Playwright against the **built** app (`npm run build` + `node e2e/serve.ts`) on a new SQLite file
per run, desktop and mobile projects.

- Tests share one database: create data with unique names through the `team` fixture
  (`fixtures.ts`), never rely on a clean board.
- `openAs(page, memberId, path)` opens the app already identified (local mode).
- Each new screen gets an axe check; each new flow gets a spec written from the user's side
  (roles and visible French text).
- `PLAYWRIGHT_CHANNEL=chrome npm run e2e` reuses an installed Chrome; otherwise run
  `npx playwright install chromium` once.
