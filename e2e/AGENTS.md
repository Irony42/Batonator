# e2e

Playwright against the **built** app (`npm run build` + `node e2e/serve.ts`) on a new SQLite file
per run. Five projects: `chromium-desktop`, `chromium-mobile`, `firefox-desktop`,
`webkit-desktop` (Safari), `webkit-mobile` (iPhone). Locally `npm run e2e` runs the Chromium ones;
the CI runs one job per engine (desktop and mobile together): Chromium only on pull requests,
Chromium, Firefox and WebKit on `main` and the weekly run. CI jobs run inside `mcr.microsoft.com/playwright:v<version>-noble`: when you bump
`@playwright/test`, bump that image tag in `.github/workflows/ci.yml` too (a CI step checks it).

- Tests share one database: create data with unique names through the `team` fixture
  (`fixtures.ts`), never rely on a clean board.
- `openAs(page, memberId, path)` opens the app already identified (local mode).
- `signed-in.spec.ts` runs against a second server on :4174 started with
  `IDENTITY_MODE=trusted-header`: tests set `x-batonator-account` like the Cloudflare Worker would.
- Each new screen gets an axe check; each new flow gets a spec written from the user's side
  (roles and visible French text).
- `PLAYWRIGHT_CHANNEL=chrome npm run e2e` reuses an installed Chrome; otherwise run
  `npx playwright install chromium` once (`npx playwright install` for `npm run e2e:all`).
- Write specs that work in every engine: Safari does not focus a clicked button, Firefox has no
  mobile emulation. Assert what the user sees, not engine quirks.
