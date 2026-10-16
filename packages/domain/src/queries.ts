import { cannotRateReason } from './commands.ts';
import { RATING_LABELS, type BatonId, type MemberId, type Rating, type StarId } from './events.ts';
import { addDays, RULES, utcDay } from './rules.ts';
import type { Baton, Star, State } from './state.ts';

// Read models returned by the API. Plain JSON, no Map.

export interface MemberView {
  id: MemberId;
  displayName: string;
}

export interface BoardRow {
  member: MemberView;
  /** Active bâtons received, self-reported ones included. */
  received: number;
  /** Active bâtons given to someone else. */
  given: number;
  /** Self-reported bâtons ("auto-bâtons"). */
  selfReported: number;
  /** Active stars received: blunders, not jokes (#56). */
  stars: number;
}

export interface StarView {
  id: StarId;
  target: MemberView;
  giver: MemberView;
  reason: string;
  givenAt: string;
  status: 'active' | 'undone';
  /** Milliseconds left to undo, for the giver only. */
  undoMsLeft: number;
}

export interface RatingSummary {
  count: number;
  average: number | null;
  /** Number of votes per value, index 0 = rating 1. */
  histogram: [number, number, number, number, number];
}

export interface FeedItem {
  id: BatonId;
  target: MemberView;
  giver: MemberView;
  quote: string;
  jokeDate: string;
  givenAt: string;
  ratingCount: number;
}

export interface JokeView extends FeedItem {
  context: string;
  witnesses: MemberView[];
  status: 'active' | 'undone';
  /** The viewer's own rating, if any. */
  myRating: Rating | null;
  /** Null when the viewer cannot rate, with the reason. */
  cannotRate: string | null;
  /** Hidden (null) until the viewer has voted, so nobody follows the crowd. */
  ratings: RatingSummary | null;
  score: number | null;
  /** Milliseconds left to undo, for the giver only. */
  undoMsLeft: number;
}

export interface MemberJoke extends FeedItem {
  /** The viewer's own rating, if any. */
  myRating: Rating | null;
  /** Hidden (null) until the viewer has voted, like on the joke page. */
  average: number | null;
}

export interface MemberProfile extends BoardRow {
  /** Active jokes this member told, newest first. */
  jokes: MemberJoke[];
  /** Active stars this member got, newest first. */
  starsReceived: StarView[];
}

export type TopPeriod = 'week' | 'month' | 'year' | 'all';
export const TOP_PERIODS: readonly TopPeriod[] = ['week', 'month', 'year', 'all'];

export interface TopEntry {
  rank: number;
  id: BatonId;
  target: MemberView;
  giver: MemberView;
  quote: string;
  jokeDate: string;
  average: number;
  votes: number;
  score: number;
  label: string;
}

export function memberView(state: State, id: MemberId): MemberView {
  const member = state.members.get(id);
  return { id, displayName: member?.displayName ?? 'Inconnu' };
}

/** The member a sign-in account belongs to, or null if not linked yet. */
export function memberIdForAccount(state: State, accountId: string): MemberId | null {
  return state.accounts.get(accountId) ?? null;
}

/** Members nobody has signed in as yet: what a newcomer can claim ("C'est moi"). */
export function claimableMembers(state: State): MemberView[] {
  return listMembers(state).filter((m) => !state.members.get(m.id)?.accountId);
}

export function listMembers(state: State): MemberView[] {
  return [...state.members.values()]
    .map((m) => ({ id: m.id, displayName: m.displayName }))
    .sort((a, b) => a.displayName.localeCompare(b.displayName, 'fr'));
}

export function board(state: State): BoardRow[] {
  const rows = new Map<MemberId, BoardRow>();
  for (const member of listMembers(state)) {
    rows.set(member.id, { member, received: 0, given: 0, selfReported: 0, stars: 0 });
  }
  for (const baton of state.batons.values()) {
    if (baton.status !== 'active') continue;
    const target = rows.get(baton.targetId);
    if (target) target.received += 1;
    if (baton.giverId === baton.targetId) {
      if (target) target.selfReported += 1;
    } else {
      const giver = rows.get(baton.giverId);
      if (giver) giver.given += 1;
    }
  }
  for (const star of state.stars.values()) {
    const target = rows.get(star.targetId);
    if (target && star.status === 'active') target.stars += 1;
  }
  return [...rows.values()].sort(
    (a, b) =>
      b.received - a.received || a.member.displayName.localeCompare(b.member.displayName, 'fr'),
  );
}

export function feed(state: State, limit = 20): FeedItem[] {
  return [...state.batons.values()]
    .filter((b) => b.status === 'active')
    .sort((a, b) => b.givenAt.localeCompare(a.givenAt))
    .slice(0, limit)
    .map((b) => feedItem(state, b));
}

/** Newest jokes the viewer may still rate and has not rated: the board's « À noter ». */
export function jokesToRate(state: State, viewerId: MemberId, now: Date, limit = 3): FeedItem[] {
  return [...state.batons.values()]
    .filter((b) => !b.ratings.has(viewerId) && cannotRateReason(b, viewerId, now) === null)
    .sort((a, b) => b.givenAt.localeCompare(a.givenAt) || a.id.localeCompare(b.id))
    .slice(0, limit)
    .map((b) => feedItem(state, b));
}

export function jokeView(
  state: State,
  batonId: BatonId,
  viewerId: MemberId | null,
  now: Date,
): JokeView | null {
  const baton = state.batons.get(batonId);
  if (!baton) return null;
  const myRating = viewerId ? (baton.ratings.get(viewerId) ?? null) : null;
  const reason = viewerId ? cannotRateReason(baton, viewerId, now) : null;
  const summary = ratingSummary(baton);
  const canSeeRatings = canSeeRatingsOf(baton, viewerId);
  const undoMsLeft = undoMsLeftFor(baton, viewerId, now);

  return {
    ...feedItem(state, baton),
    context: baton.context,
    witnesses: baton.witnesses.map((id) => memberView(state, id)),
    status: baton.status,
    myRating,
    cannotRate: viewerId ? (reason?.message ?? null) : 'Choisis qui tu es pour noter.',
    ratings: canSeeRatings ? summary : null,
    score: canSeeRatings && summary.average !== null ? bayesianScore(summary) : null,
    undoMsLeft,
  };
}

export function memberProfile(
  state: State,
  memberId: MemberId,
  viewerId: MemberId | null,
): MemberProfile | null {
  const row = board(state).find((r) => r.member.id === memberId);
  if (!row) return null;
  const jokes = [...state.batons.values()]
    .filter((b) => b.status === 'active' && b.targetId === memberId)
    .sort((a, b) => b.givenAt.localeCompare(a.givenAt))
    .map((baton) => ({
      ...feedItem(state, baton),
      myRating: viewerId ? (baton.ratings.get(viewerId) ?? null) : null,
      average: canSeeRatingsOf(baton, viewerId) ? ratingSummary(baton).average : null,
    }));
  const starsReceived = [...state.stars.values()]
    .filter((s) => s.status === 'active' && s.targetId === memberId)
    .sort((a, b) => b.givenAt.localeCompare(a.givenAt))
    .map((star) => toStarView(state, star, viewerId, null));
  return { ...row, jokes, starsReceived };
}

/** The newest active stars, for the board. */
export function starFeed(state: State, limit = 20): StarView[] {
  return [...state.stars.values()]
    .filter((s) => s.status === 'active')
    .sort((a, b) => b.givenAt.localeCompare(a.givenAt) || a.id.localeCompare(b.id))
    .slice(0, limit)
    .map((star) => toStarView(state, star, null, null));
}

export function starView(
  state: State,
  starId: StarId,
  viewerId: MemberId | null,
  now: Date,
): StarView | null {
  const star = state.stars.get(starId);
  return star ? toStarView(state, star, viewerId, now) : null;
}

/** `now` is only needed to tell the giver how long they can still undo. */
function toStarView(
  state: State,
  star: Star,
  viewerId: MemberId | null,
  now: Date | null,
): StarView {
  const undoMsLeft = now ? undoMsLeftFor(star, viewerId, now) : 0;
  return {
    id: star.id,
    target: memberView(state, star.targetId),
    giver: memberView(state, star.giverId),
    reason: star.reason,
    givenAt: star.givenAt,
    status: star.status,
    undoMsLeft,
  };
}

/** Ratings stay hidden until you voted, so nobody follows the crowd; the two parties always see them. */
export function canSeeRatingsOf(baton: Baton, viewerId: MemberId | null): boolean {
  if (!viewerId) return false;
  return baton.ratings.has(viewerId) || viewerId === baton.targetId || viewerId === baton.giverId;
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
 * Bayesian average: a joke with one vote of 5 does not beat a joke at 3.9 with 12 votes.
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

export function top(state: State, period: TopPeriod, now: Date): TopEntry[] {
  const inPeriod = periodFilter(period, now);
  return [...state.batons.values()]
    .filter((b) => b.status === 'active' && inPeriod(b.jokeDate))
    .map((b) => ({ baton: b, summary: ratingSummary(b) }))
    .filter(({ summary }) => summary.count >= RULES.minVotesForRanking)
    .map(({ baton, summary }) => ({ baton, summary, score: bayesianScore(summary) }))
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.summary.count - a.summary.count ||
        b.baton.jokeDate.localeCompare(a.baton.jokeDate) ||
        b.baton.givenAt.localeCompare(a.baton.givenAt),
    )
    .slice(0, RULES.topSize)
    .map(({ baton, summary, score }, index) => ({
      rank: index + 1,
      id: baton.id,
      target: memberView(state, baton.targetId),
      giver: memberView(state, baton.giverId),
      quote: baton.quote,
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

function feedItem(state: State, baton: Baton): FeedItem {
  return {
    id: baton.id,
    target: memberView(state, baton.targetId),
    giver: memberView(state, baton.giverId),
    quote: baton.quote,
    jokeDate: baton.jokeDate,
    givenAt: baton.givenAt,
    ratingCount: baton.ratings.size,
  };
}

/** How long the giver can still take a bâton or a star back; 0 for anyone else. */
function undoMsLeftFor(
  given: { giverId: MemberId; givenAt: string; status: 'active' | 'undone' },
  viewerId: MemberId | null,
  now: Date,
): number {
  if (viewerId !== given.giverId || given.status !== 'active') return 0;
  return Math.max(0, RULES.undoWindowMs - (now.getTime() - Date.parse(given.givenAt)));
}
