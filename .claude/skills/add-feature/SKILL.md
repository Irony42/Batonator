---
name: add-feature
description: Build a Batonator feature as a vertical slice (domain rule, API route, React screen) with unit, integration and end-to-end tests. Use for any user-visible change such as Top 10 periods, badges, Rewind, Tribunal, Teams notifications.
---

# Add a feature

1. **Restate the rule in one paragraph of French product language** and list the edge cases
   (limits, time windows, who may do it, what the count becomes). Check `docs/glossary.md` for
   the words, and `docs/adr/` for decisions you must not reopen.
2. **Tests first**, at the lowest level that can prove each rule:
   - rule or calculation → `packages/domain` unit test;
   - HTTP contract, persistence, status codes → `packages/api` integration test;
   - what a person sees and clicks → `e2e/` spec (+ axe check if it is a new screen).
3. **Domain** first (pure), then **API**, then **web**. If the feature records something new,
   follow the `add-event` skill.
4. **Web**: French copy, kind tone, keyboard reachable, works at 375 px wide, both themes.
   Use roles and accessible names the e2e test can target.
5. Run the app (`npm run seed` once, `npm run dev`) and look at the screen yourself.
6. `npm run verify`, then summarise what changed and what you did not cover.
