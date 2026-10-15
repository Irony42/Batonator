# packages/web

React 19 + Vite + TanStack Query. Hash routes (`#/`, `#/top`, `#/blague/:id`, `#/membre/:id`) in `router.ts`.

- `api.ts` — the only place that calls `fetch`. Writes send `x-member-id` and, for creations,
  an `Idempotency-Key` generated once per form.
- Session: `App.tsx` asks `GET /api/me`. Local mode: the member picked in `IdentityPicker`
  (stored by `identity.ts` in `localStorage`, try/catch: storage can be blocked). Signed-in mode
  (Cloudflare Access): the linked member, or `WelcomeScreen` on first sign-in ("C'est moi" or
  join). No identity switch and a "Se déconnecter" link (`/cdn-cgi/access/logout`) when signed in.
- `components/` — one screen or widget per file. `Tally` draws the bâtons (groups of five).
- `styles.css` — whiteboard theme (light) and anthracite slate (dark) as CSS variables; dark applies
  under `html[data-theme='dark']`. `theme.ts` holds the light / dark choice (stored, else the system
  preference); `index.html` sets `data-theme` before the first paint. Respect `prefers-reduced-motion`.
- Styles ("chartes"): `brands.ts` lists them; each one picked in the footer sets `data-style` on
  `<html>`. A style is one CSS file in `src/brands/` (rules under `[data-style='<id>']`, light and
  `[data-theme='dark']`) plus its assets in `public/brands/<id>/` (logo, fonts with their licence).
  Brand colours that fail contrast as text go on frames and badges only.
- Types come from `@batonator/domain` (read models), never redeclared here.

UI copy is French. Every interactive element is reachable by keyboard and has an accessible name:
the e2e suite runs axe on each screen and fails on any violation.

Tests: `*.test.tsx` with Testing Library (`npm test -w @batonator/web`). Query by role and name,
not by class, except for drawing details.
