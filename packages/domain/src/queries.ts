import { cannotRateReason } from './commands.ts';
import type { BatonId, MemberId, Rating } from './events.ts';
import { listMembers, memberView, type MemberView } from './members.ts';
import {
  bayesianScore,
  canReadJoke,
  canSeeRatingsOf,
  ratingSummary,
  type RatingSummary,
} from './ratings.ts';
import { toStarView, type StarView } from './starViews.ts';
import { RULES } from './rules.ts';
import { isAuthor, type Baton, type State } from './state.ts';
import { undoMsLeftFor } from './undo.ts';

// Read models of the board: the ranking, the feed, a joke, a member. Plain JSON, no Map.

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

export interface FeedItem {
  id: BatonId;
  target: MemberView;
  /** The other authors of a joke told together (#96), empty for one author. */
  coAuthors: MemberView[];
  giver: MemberView;
  /** Null for a secret joke the viewer may not read (#83). */
  quote: string | null;
  /** What it was about, shown before the joke; empty when none, null with a hidden quote. */
  context: string | null;
  /** Secret défense: only the author, the giver and the witnesses read it. */
  secret: boolean;
  jokeDate: string;
  givenAt: string;
  ratingCount: number;
}

export interface JokeView extends FeedItem {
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
  /** When the text was last fixed, null if never. */
  editedAt: string | null;
  /** Milliseconds left to fix the text, for the author and the giver only. */
  editMsLeft: number;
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

export function board(state: State): BoardRow[] {
  const rows = new Map<MemberId, BoardRow>();
  for (const member of listMembers(state)) {
    rows.set(member.id, { member, received: 0, given: 0, selfReported: 0, stars: 0 });
  }
  for (const baton of state.batons.values()) {
    if (baton.status !== 'active') continue;
    // Each author gets the bâton (#96); the giver gave one, however many authors it has.
    for (const author of baton.authors) {
      const row = rows.get(author);
      if (!row) continue;
      row.received += 1;
      if (author === baton.giverId) row.selfReported += 1;
    }
    if (baton.authors.some((a) => a !== baton.giverId)) {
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

export function feed(state: State, viewerId: MemberId | null, limit = 20): FeedItem[] {
  return [...state.batons.values()]
    .filter((b) => b.status === 'active')
    .sort((a, b) => b.givenAt.localeCompare(a.givenAt))
    .slice(0, limit)
    .map((b) => feedItem(state, b, viewerId));
}

/** Newest jokes the viewer may still rate and has not rated: the board's « À noter ». */
export function jokesToRate(state: State, viewerId: MemberId, now: Date, limit = 3): FeedItem[] {
  return [...state.batons.values()]
    .filter((b) => !b.ratings.has(viewerId) && cannotRateReason(b, viewerId, now) === null)
    .sort((a, b) => b.givenAt.localeCompare(a.givenAt) || a.id.localeCompare(b.id))
    .slice(0, limit)
    .map((b) => feedItem(state, b, viewerId));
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
    ...feedItem(state, baton, viewerId),
    witnesses: baton.witnesses.map((id) => memberView(state, id)),
    status: baton.status,
    myRating,
    cannotRate: viewerId ? (reason?.message ?? null) : 'Choisis qui tu es pour noter.',
    ratings: canSeeRatings ? summary : null,
    score: canSeeRatings && summary.average !== null ? bayesianScore(summary) : null,
    undoMsLeft,
    editedAt: baton.editedAt,
    editMsLeft: editMsLeftFor(baton, viewerId, now),
  };
}

function editMsLeftFor(baton: Baton, viewerId: MemberId | null, now: Date): number {
  const party = isAuthor(baton, viewerId) || viewerId === baton.giverId;
  if (!party || baton.status !== 'active') return 0;
  return Math.max(0, RULES.editWindowMs - (now.getTime() - Date.parse(baton.givenAt)));
}

export function memberProfile(
  state: State,
  memberId: MemberId,
  viewerId: MemberId | null,
): MemberProfile | null {
  const row = board(state).find((r) => r.member.id === memberId);
  if (!row) return null;
  const jokes = [...state.batons.values()]
    .filter((b) => b.status === 'active' && isAuthor(b, memberId))
    .sort((a, b) => b.givenAt.localeCompare(a.givenAt))
    .map((baton) => ({
      ...feedItem(state, baton, viewerId),
      myRating: viewerId ? (baton.ratings.get(viewerId) ?? null) : null,
      average: canSeeRatingsOf(baton, viewerId) ? ratingSummary(baton).average : null,
    }));
  const starsReceived = [...state.stars.values()]
    .filter((s) => s.status === 'active' && s.targetId === memberId)
    .sort((a, b) => b.givenAt.localeCompare(a.givenAt))
    .map((star) => toStarView(state, star, viewerId, null));
  return { ...row, jokes, starsReceived };
}

function feedItem(state: State, baton: Baton, viewerId: MemberId | null): FeedItem {
  return {
    id: baton.id,
    target: memberView(state, baton.targetId),
    coAuthors: baton.authors.slice(1).map((id) => memberView(state, id)),
    giver: memberView(state, baton.giverId),
    quote: canReadJoke(baton, viewerId) ? baton.quote : null,
    context: canReadJoke(baton, viewerId) ? baton.context : null,
    secret: baton.hidden,
    jokeDate: baton.jokeDate,
    givenAt: baton.givenAt,
    // Ratings count nowhere while a joke is secret, not even how many there were (#83).
    ratingCount: baton.hidden ? 0 : baton.ratings.size,
  };
}
