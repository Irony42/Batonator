import type { MemberId, StarId } from './events.ts';
import { memberView, type MemberView } from './members.ts';
import type { Star, State } from './state.ts';
import { undoMsLeftFor } from './undo.ts';

// Read models of the stars (#56). Plain JSON, no Map.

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
export function toStarView(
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
