# packages/worker

Batonator on Cloudflare: a Worker in front of one Durable Object (`Board`) that holds the
SQLite event log and the in-memory projection. Same service and routes as the Node server
(`@batonator/api`), different storage adapter (`durableSqlite`).

- `src/index.ts` — Worker. Only `/api/*` runs it (`assets.run_worker_first`); the web app is
  served as static assets. Refuses any API request that did not go through Cloudflare Access.
- `src/accessJwt.ts` — verifies `Cf-Access-Jwt-Assertion` (RS256, team JWKS, `iss`, `aud`, `exp`),
  needed when Access is a Zero Trust application rather than the Worker's own integration
  (then `ctx.access` is not set). `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD` come from the deploy.
- `src/account.ts` — reads the Access identity (`ctx.access.getIdentity()` or the verified token;
  stable `user_uuid` / `sub`),
  strips identity headers sent by the browser and sets `x-batonator-account` for the Durable
  Object, which trusts it because only this Worker can reach it.
  `DEV_ACCOUNT_EMAIL` (wrangler dev `--var`) is honoured on localhost only. A service token
  (the nightly backup) gets `x-batonator-service: 1` instead, the only way to `GET /api/export` and
  `POST /api/admin/import`; the Worker strips that header from every other request. Only the
  `common_name` of a verified token proves it: an identity without email does not.
- `src/board.ts` — the Durable Object: `SqlEventStore` on `ctx.storage`, `BatonatorService`,
  `createApp({ account: trustedHeaderAccount })`.
- `src/teams.ts` — Teams cards: bâtons and stars after the undo window (Durable Object alarm),
  the New Year card from the Worker's `scheduled` handler (cron in `wrangler.jsonc`).
- `wrangler.jsonc` — no secret in it, ever. Account id and API token come from the environment.

Checks: `npm test -w @batonator/worker` (unit), `npm run check -w @batonator/worker` (bundle,
no upload), `npm run build && npm run smoke -w @batonator/worker` (real Workers runtime via
wrangler dev: schema and triggers, identity, persistence across a restart).

Never change the Durable Object class name or the `migrations` history: that would create a new,
empty board. Add a migration entry instead.
