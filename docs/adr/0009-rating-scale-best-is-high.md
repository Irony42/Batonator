# 0009 — Ratings: 5 is the best joke

- Status: accepted
- Date: 2026-11-19

## Context

Since the start, teammates rated a joke on the « Indice de Pourritude »: 1 « Ça passe… presque
drôle », 5 « Légendaire, à encadrer », and the Top 10 ranked the highest scores, i.e. the worst
jokes. People did not get it: voting high for the worst joke goes against every rating they know.

## Decision

- The scale is turned around: **1 is the worst joke, 5 the best**. Labels: 1 « Nulle à pleurer »,
  2 « Pourrie », 3 « Bof », 4 « Pas mal », 5 « Drôle, en vrai ».
- `JokeRated` and `RatingChanged` keep their shape and get `schemaVersion: 2`, which means « on
  the new scale ». Version 1 events stay in the log untouched; the projection reads them upside
  down (`ratingOf`: value → 6 − value). The mapping is exact (same five steps, reversed), so
  every past vote, average, Top 10 and Rewind keeps its meaning. No new season is needed.
- Two Top 10s: the worst jokes (lowest Bayesian scores) and the best ones (highest), at
  `#/top` and `#/top/meilleures`, `GET /api/top?kind=worst|best` (`worst` by default). Same
  rules: at least 4 votes, same prior, same periods.
- The rating route takes `{ score }` instead of `{ value }`. A page loaded before the switch
  still sends `{ value }` on the old scale: it is refused (422, « recharge la page »), so no
  vote is recorded upside down.
- The Rewind follows: the signature joke and the joke of the period are the lowest scores, the
  team also gets its best joke, and the « Juge implacable » gives an average of 2 or less.

## Consequences

- Votes cast by people who had misunderstood the old scale stay as they were cast, now read on
  the new one. Anyone can still change their vote within the 30-day window.
- Any tool reading the log directly must read `schemaVersion` on rating events.
- A version 1 `RatingChanged.previous` is on the old scale, like its `value`. The projection
  does not read `previous`.
