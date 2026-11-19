import {
  ratingOf,
  type BatonId,
  type DomainEvent,
  type MemberId,
  type Rating,
  type StarId,
} from './events.ts';

export interface Member {
  id: MemberId;
  displayName: string;
  joinedAt: string;
  /** Set once the member signed in with an account (MemberLinked). */
  accountId?: string;
  email?: string;
  /** SHA-256 of the profile photo (AvatarChanged), unset for the initials. */
  avatarHash?: string;
}

export interface Baton {
  id: BatonId;
  givenEventId: string;
  targetId: MemberId;
  giverId: MemberId;
  quote: string;
  context: string;
  jokeDate: string;
  givenAt: string;
  witnesses: MemberId[];
  status: 'active' | 'undone';
  /** Secret défense (#83): only the author, the giver and the witnesses read it. */
  hidden: boolean;
  /** When the text was last fixed (JokeEdited), null if never. */
  editedAt: string | null;
  /** One rating per member, last value wins, on today's scale (5 = best). */
  ratings: Map<MemberId, Rating>;
}

export interface Star {
  id: StarId;
  givenEventId: string;
  targetId: MemberId;
  giverId: MemberId;
  reason: string;
  givenAt: string;
  status: 'active' | 'undone';
}

/** Projection of the event log. Always rebuildable with replay(). */
export interface State {
  members: Map<MemberId, Member>;
  batons: Map<BatonId, Baton>;
  stars: Map<StarId, Star>;
  /** Sign-in account id → member. */
  accounts: Map<string, MemberId>;
  eventCount: number;
}

export function emptyState(): State {
  return {
    members: new Map(),
    batons: new Map(),
    stars: new Map(),
    accounts: new Map(),
    eventCount: 0,
  };
}

/**
 * Applies one event to the projection, in place. This is the only place where state changes.
 * It must never reject an event that a command accepted: validation belongs to commands.
 */
export function apply(state: State, event: DomainEvent): void {
  switch (event.type) {
    case 'MemberJoined':
      state.members.set(event.data.memberId, {
        id: event.data.memberId,
        displayName: event.data.displayName,
        joinedAt: event.occurredAt,
      });
      break;
    case 'MemberLinked': {
      const member = state.members.get(event.data.memberId);
      if (!member) throw new Error(`MemberLinked references unknown member ${event.data.memberId}`);
      member.accountId = event.data.accountId;
      member.email = event.data.email;
      state.accounts.set(event.data.accountId, event.data.memberId);
      break;
    }
    case 'AvatarChanged':
      mustGetMember(state, event.data.memberId, event.type).avatarHash = event.data.avatarHash;
      break;
    case 'AvatarRemoved':
      delete mustGetMember(state, event.data.memberId, event.type).avatarHash;
      break;
    case 'BatonGiven':
      state.batons.set(event.data.batonId, {
        id: event.data.batonId,
        givenEventId: event.eventId,
        targetId: event.data.targetId,
        giverId: event.data.giverId,
        quote: event.data.quote,
        context: event.data.context,
        jokeDate: event.data.jokeDate,
        givenAt: event.occurredAt,
        witnesses: [...event.data.witnesses],
        status: 'active',
        hidden: false,
        editedAt: null,
        ratings: new Map(),
      });
      break;
    case 'BatonUndone': {
      const baton = mustGetBaton(state, event.data.batonId, event.type);
      baton.status = 'undone';
      break;
    }
    case 'JokeEdited': {
      const baton = mustGetBaton(state, event.data.batonId, event.type);
      baton.quote = event.data.quote;
      baton.context = event.data.context;
      baton.editedAt = event.occurredAt;
      break;
    }
    case 'JokeHidden':
    case 'JokeRevealed':
      mustGetBaton(state, event.data.batonId, event.type).hidden = event.type === 'JokeHidden';
      break;
    case 'JokeRated':
    case 'RatingChanged': {
      const baton = mustGetBaton(state, event.data.batonId, event.type);
      baton.ratings.set(event.data.raterId, ratingOf(event, event.data.value));
      break;
    }
    case 'StarGiven':
      state.stars.set(event.data.starId, {
        id: event.data.starId,
        givenEventId: event.eventId,
        targetId: event.data.targetId,
        giverId: event.data.giverId,
        reason: event.data.reason,
        givenAt: event.occurredAt,
        status: 'active',
      });
      break;
    case 'StarUndone': {
      const star = state.stars.get(event.data.starId);
      if (!star) throw new Error(`StarUndone references unknown star ${event.data.starId}`);
      star.status = 'undone';
      break;
    }
    default: {
      const unknown: never = event;
      throw new Error(`Unknown event type: ${JSON.stringify(unknown)}`);
    }
  }
  state.eventCount += 1;
}

export function replay(events: Iterable<DomainEvent>): State {
  const state = emptyState();
  for (const event of events) apply(state, event);
  return state;
}

function mustGetMember(state: State, memberId: MemberId, type: string): Member {
  const member = state.members.get(memberId);
  if (!member) throw new Error(`${type} references unknown member ${memberId}`);
  return member;
}

function mustGetBaton(state: State, batonId: BatonId, type: string): Baton {
  const baton = state.batons.get(batonId);
  if (!baton) throw new Error(`${type} references unknown baton ${batonId}`);
  return baton;
}
