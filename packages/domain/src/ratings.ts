import { RATING_LABELS, type BatonId, type MemberId, type Rating } from './events.ts';
import { memberView, type MemberView } from './members.ts';
import { addDays, RULES, utcDay } from './rules.ts';
import { isAuthor, type Baton, type State } from './state.ts';

// Ratings, the Bayesian score and the two Top 10s. Plain JSON, no Map.

export interface RatingSummary {
  count: number;
  average: number | null;
  /** Number of votes per value, index 0 = rating 1. */
  histogram: [number, number, number, number, number];
}

export type TopPeriod = 'week' | 'month' | 'year' | 'all';

export const TOP_PERIODS: readonly TopPeriod[] = ['week', 'month', 'year', 'all'];

/** The worst jokes (lowest scores) or the best ones (highest scores). */
export type TopKind = 'worst' | 'best';

export const TOP_KINDS: readonly TopKind[] = ['worst', 'best'];

export interface TopEntry {
  rank: number;
  id: BatonId;
  target: MemberView;
  /** The other authors of a joke told together (#96). */
  coAuthors: MemberView[];
  giver: MemberView;
  quote: string;
  /** What it was about, shown before the joke; empty when none. */
  context: string;
  jokeDate: string;
  average: number;
  votes: number;
  score: number;
  label: string;
}

/** What everyone else reads instead of a secret joke (#83). */
export const SECRET_JOKE_LABEL = 'Blague classée secret défense 🤐';

/** A secret joke is read by its author, its giver and the witnesses only (#83). */
export function canReadJoke(baton: Baton, viewerId: MemberId | null): boolean {
  if (!baton.hidden) return true;
  if (!viewerId) return false;
  return (
    isAuthor(baton, viewerId) || viewerId === baton.giverId || baton.witnesses.includes(viewerId)
  );
}

/**
 * Ratings stay hidden until you voted, so nobody follows the crowd. The author, who cannot vote,
 * always sees them. The giver votes like anyone else since #67, so the same rule applies to them.
 * A secret joke shows no ratings at all: they do not count while it is secret (#83).
 */
export function canSeeRatingsOf(baton: Baton, viewerId: MemberId | null): boolean {
  if (!viewerId || baton.hidden) return false;
  return baton.ratings.has(viewerId) || isAuthor(baton, viewerId);
}

export function ratingSummary(baton: Baton): RatingSummary {
  const histogram: RatingSummary['histogram'] = [0, 0, 0, 0, 0];
  let sum = 0;
  for (const value of baton.ratings.values()) {
    histogram[value - 1] = (histogram[value - 1] ?? 0) + 1;
    sum += value;
  }
  const count = baton.ratings.size;
  return { count, average: count ? sum / count : null, histogram };
}

/**
 * Bayesian average: a joke with one vote of 5 does not beat a joke at 3.9 with 12 votes, and one
 * vote of 1 does not sink below a joke at 1.6 with 12 votes.
 * score = (v / (v + m)) * R + (m / (v + m)) * C
 */
export function bayesianScore(
  summary: Pick<RatingSummary, 'count' | 'average'>,
  m: number = RULES.bayesM,
  c: number = RULES.bayesC,
): number {
  const v = summary.count;
  const r = summary.average ?? c;
  return (v / (v + m)) * r + (m / (v + m)) * c;
}

export function top(state: State, period: TopPeriod, now: Date, kind: TopKind): TopEntry[] {
  const inPeriod = periodFilter(period, now);
  // Worst first for 'worst', best first for 'best'. Ties: more votes, then the newest joke.
  const direction = kind === 'best' ? 1 : -1;
  return [...state.batons.values()]
    .filter((b) => b.status === 'active' && !b.hidden && inPeriod(b.jokeDate))
    .map((b) => ({ baton: b, summary: ratingSummary(b) }))
    .filter(({ summary }) => summary.count >= RULES.minVotesForRanking)
    .map(({ baton, summary }) => ({ baton, summary, score: bayesianScore(summary) }))
    .sort(
      (a, b) =>
        direction * (b.score - a.score) ||
        b.summary.count - a.summary.count ||
        b.baton.jokeDate.localeCompare(a.baton.jokeDate) ||
        b.baton.givenAt.localeCompare(a.baton.givenAt),
    )
    .slice(0, RULES.topSize)
    .map(({ baton, summary, score }, index) => ({
      rank: index + 1,
      id: baton.id,
      target: memberView(state, baton.targetId),
      coAuthors: baton.authors.slice(1).map((id) => memberView(state, id)),
      giver: memberView(state, baton.giverId),
      quote: baton.quote,
      context: baton.context,
      jokeDate: baton.jokeDate,
      average: summary.average ?? 0,
      votes: summary.count,
      score,
      label: RATING_LABELS[Math.min(5, Math.max(1, Math.round(score))) as Rating],
    }));
}

function periodFilter(period: TopPeriod, now: Date): (day: string) => boolean {
  const today = utcDay(now);
  switch (period) {
    case 'week': {
      const from = addDays(today, -6);
      return (day) => day >= from && day <= today;
    }
    case 'month':
      return (day) => day.slice(0, 7) === today.slice(0, 7);
    case 'year':
      return (day) => day.slice(0, 4) === today.slice(0, 4);
    case 'all':
      return () => true;
  }
}
