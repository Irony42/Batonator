// Events are the only source of truth. Never change the meaning of an existing event type:
// add a new type, or bump schemaVersion and keep reading the old one.

export type MemberId = string;
export type BatonId = string;
export type StarId = string;

interface Envelope<TType extends string, TData> {
  eventId: string;
  type: TType;
  schemaVersion: 1;
  occurredAt: string; // ISO 8601, server clock
  actorId: MemberId;
  data: TData;
}

export type MemberJoined = Envelope<'MemberJoined', { memberId: MemberId; displayName: string }>;

export type BatonGiven = Envelope<
  'BatonGiven',
  {
    batonId: BatonId;
    targetId: MemberId;
    giverId: MemberId;
    quote: string;
    context: string;
    jokeDate: string; // YYYY-MM-DD, when the joke was told
    witnesses: MemberId[];
  }
>;

/** Cancels a bâton within the undo window. The bâton stays in the log, it just stops counting. */
export type BatonUndone = Envelope<'BatonUndone', { batonId: BatonId; givenEventId: string }>;

export type JokeRated = Envelope<
  'JokeRated',
  { batonId: BatonId; raterId: MemberId; value: Rating }
>;

export type RatingChanged = Envelope<
  'RatingChanged',
  { batonId: BatonId; raterId: MemberId; value: Rating; previous: Rating }
>;

/**
 * A joke classified « secret défense » (#83): the bâton still counts, but only its author, its
 * giver and the witnesses read it. Nobody rates it, and it stays out of the Top 10 and the Rewind.
 * Hiding is not erasing: the text stays in BatonGiven (and any JokeEdited), in the log and in
 * the backups.
 */
export type JokeHidden = Envelope<'JokeHidden', { batonId: BatonId }>;

/** Lifts the secret: the joke is public again. */
export type JokeRevealed = Envelope<'JokeRevealed', { batonId: BatonId }>;

/**
 * The author or the giver fixes the joke's text or its context within a day of the bâton. The
 * event holds the whole new text; the previous one stays in the log, in the bâton's history.
 */
export type JokeEdited = Envelope<
  'JokeEdited',
  { batonId: BatonId; quote: string; context: string }
>;

/**
 * A star: a blunder, often technical (a big bug left in prod, an expensive service left running).
 * No vote on stars, just why it was given (#56).
 */
export type StarGiven = Envelope<
  'StarGiven',
  { starId: StarId; targetId: MemberId; giverId: MemberId; reason: string }
>;

/** Cancels a star within the undo window, like BatonUndone. */
export type StarUndone = Envelope<'StarUndone', { starId: StarId; givenEventId: string }>;

/**
 * Ties a member to a sign-in account (Cloudflare Access, Entra ID…), for good.
 * `accountId` is the provider's stable id: emails can change, it does not.
 */
export type MemberLinked = Envelope<
  'MemberLinked',
  { memberId: MemberId; accountId: string; email: string }
>;

/**
 * A member's profile photo (#72). Only the SHA-256 of the image: the bytes live outside the log
 * (docs/adr/0007), and a photo missing there falls back to the initials.
 */
export type AvatarChanged = Envelope<'AvatarChanged', { memberId: MemberId; avatarHash: string }>;

/** Back to the initials. */
export type AvatarRemoved = Envelope<'AvatarRemoved', { memberId: MemberId }>;

export type DomainEvent =
  | MemberJoined
  | MemberLinked
  | AvatarChanged
  | AvatarRemoved
  | BatonGiven
  | BatonUndone
  | JokeRated
  | RatingChanged
  | JokeHidden
  | JokeRevealed
  | JokeEdited
  | StarGiven
  | StarUndone;
export type EventType = DomainEvent['type'];

/**
 * Every event type, exactly once. A type missing here could not be read back from the database,
 * so the compiler refuses a missing or misspelt one.
 */
const EVENT_TYPE_NAMES: { [T in EventType]: T } = {
  MemberJoined: 'MemberJoined',
  BatonGiven: 'BatonGiven',
  BatonUndone: 'BatonUndone',
  JokeRated: 'JokeRated',
  RatingChanged: 'RatingChanged',
  JokeHidden: 'JokeHidden',
  JokeRevealed: 'JokeRevealed',
  JokeEdited: 'JokeEdited',
  MemberLinked: 'MemberLinked',
  StarGiven: 'StarGiven',
  StarUndone: 'StarUndone',
  AvatarChanged: 'AvatarChanged',
  AvatarRemoved: 'AvatarRemoved',
};

export const EVENT_TYPES: readonly EventType[] = Object.values(EVENT_TYPE_NAMES);

export type Rating = 1 | 2 | 3 | 4 | 5;

/** L'Indice de Pourritude. */
export const RATING_LABELS: Record<Rating, string> = {
  1: 'Ça passe… presque drôle',
  2: 'Mou du genou',
  3: 'Pourri',
  4: 'Infect',
  5: 'Légendaire, à encadrer',
};

export function isRating(value: unknown): value is Rating {
  return value === 1 || value === 2 || value === 3 || value === 4 || value === 5;
}
