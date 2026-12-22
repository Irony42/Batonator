# packages/web

React 19 + Vite + TanStack Query. Hash routes (`#/`, `#/top`, `#/blague/:id`, `#/membre/:id`,
`#/rewind/:period[/:memberId]`) in `router.ts`.

- Rewind sharing (`RewindShare.tsx`): « Copier le lien » gives `#/rewind/<period>/<memberId>`, which
  any signed-in teammate can open. « Partager ma carte » (own Rewind only) draws the card:
  `shareCard.ts` builds the SVG from the domain's `rewindCard` (never names a colleague), each
  theme drawing it its own way (`themes/<id>/card.ts`); `shareCardImage.ts` inlines the fonts and
  turns it into a PNG on a canvas, then shares it (`navigator.share` with a file) or downloads it.

- `api.ts` — the only place that calls `fetch`. Writes send `x-member-id` and, for creations,
  an `Idempotency-Key` generated once per form.
- Session: `App.tsx` asks `GET /api/me`. Local mode: the member picked in `IdentityPicker`
  (stored by `identity.ts` in `localStorage`, try/catch: storage can be blocked). Signed-in mode
  (Cloudflare Access): the linked member, or `WelcomeScreen` on first sign-in ("C'est moi" or
  join). No identity switch: my name in the header links to my page; a "Se déconnecter" link (`/cdn-cgi/access/logout`) when signed in.
- `styles.css` imports `styles/*.css`, one file per screen, in cascade order: keep that order.
- `components/` — one screen or widget per file. `Tally` draws the bâtons (groups of five).
  `Avatar` shows the photo (`alt=""`: the name is always next to it) or the initials, also when
  the photo fails to load. `AvatarEditor` (« Changer ma photo » on my own page) crops square
  (`avatarCrop.ts`) and uploads a 256 px JPEG; no image ever comes from a third party.
- Home page (`Board.tsx`, one file per tile in `components/board/`): a bento of tiles (leader, ranking, streak, Rewind, « À noter », recent
  bâtons), same areas in every theme. `bento.ts` computes the streak and the pack progress.
- Light / dark: `colorMode.ts` (stored choice, else the system preference) sets `data-theme` on
  `<html>`; `index.html` sets it before the first paint. Toggle: `ModeToggle` (« Mode sombre »).
- Themes (« Thème » in the footer, `ThemePicker`): `themes/index.ts` lists them and sets
  `data-style` on `<html>`. A theme is a skin over the same screens, whole in its folder
  `themes/<id>/`:
  - `theme.css` redefines the tokens of `styles/tokens.css` (colours, fonts, tiles)
    under `[data-style='<id>']` and `[data-style='<id>'][data-theme='dark']`, plus its decorations;
  - `index.ts` gives its label, season, logo and words (`themes/words.ts`): tile titles, taglines, the « Paquet complet ! » moment. Only
    decorative text. Functional labels (« Mettre un bâton », rating labels, navigation) never change.
  - `card.ts` draws its Rewind card: fonts, colours (copied from its tokens), background, blocks;
  - its assets under `public/brands/<id>/` or fonts from `@fontsource` (licence kept), imported by
    its `index.ts`.

  Saison follows the four seasons (`season.ts`, `data-season` on `<html>`): its CSS, words and card
  come by season (`ThemeDef.seasons`). Its landscape is in `components/season/SeasonScene.tsx` and
  `components/season/saison/`: `landscape.ts` paints the valley (in a worker, `painter.ts`),
  `scene.ts` runs it (`weather.ts`: what falls or flies, `ambience.ts`: sky and lights,
  `perches.ts`: what settles on the tiles). `?apercu=ete` shows another season.

  Shortways has the logo's network behind the page: `components/shortways/` (`network.ts`: knots and
  shortest ways, `scene.ts`: what is painted, the page's network and the cover it opens on).

  Tableau, Arcade néon, Néo-brutal, Album de stickers and Pull moche each have a `scene.ts` in their
  folder: what they paint in the margins, and the cover of their opening, once a day (Pull moche:
  `knit.ts` draws the jumper, `decorations.ts` the felt). It is the theme's `scenery`, run by `components/scenery/` (`stage.ts`: frames, margins, timing; `ThemeScenery.tsx`: when).

  All of these open on a scene before the page comes in: `components/useOpening.ts` holds the page
  back (`data-opening` on `<html>`, hidden by CSS) and lets it in on time, a click or a key. The
  end-to-end tests mark the daily openings as seen: list a new one in `skipOpenings`
  (`e2e/fixtures.ts`).

  To add one: its folder, an entry in `THEMES`, its label in `e2e/fixtures.ts` (contrast in light
  and dark). A seasonal theme also goes in the script of `index.html`. `themes/themes.test.ts` and
  the e2e suite fail on a missing step. Respect `prefers-reduced-motion` for any animation.

- `main.tsx` imports `styles.css` before `App`, which brings the themes: their CSS must come after.
- Types come from `@batonator/domain` (read models), never redeclared here.

UI copy is French. Every interactive element is reachable by keyboard and has an accessible name:
the e2e suite runs axe on each screen and fails on any violation.

Tests: `*.test.tsx` with Testing Library (`npm test -w @batonator/web`). Query by role and name,
not by class, except for drawing details.
