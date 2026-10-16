# 0004 — The Rewind reveals averages

- Status: accepted
- Date: 2026-10-06

## Context

On the joke page, averages stay hidden until you voted, so nobody follows the crowd. The Rewind
(monthly and yearly recap) is built around averages: signature joke, most divisive joke, joke of
the month.

## Decision

The Rewind is a deliberate end-of-period reveal: it shows averages and scores of the jokes in
the period, whoever is viewing. Everywhere else the "hidden until you voted" rule stays
(`canSeeRatingsOf` in `ratings.ts`).

A Rewind is computed on read from the log, for any month or year that has bâtons. The current
period is marked "en cours"; the board announces last month's Rewind during the first 7 days.

## Consequences

- Someone can open the current month's Rewind to peek at averages of jokes still open to votes.
  Accepted: it is a game, and the joke page itself keeps the rule.
- A Rewind is deterministic (replaying the log gives the same story) and needs no storage.
