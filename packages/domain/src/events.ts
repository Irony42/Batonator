// Events are the only source of truth. Never change the meaning of an existing event type:
// add a new type, or bump schemaVersion and keep reading the old one.

export type MemberId = string;
export type BatonId = string;
export type StarId = string;

interface Envelope<TType extends string, TData, TVersion extends number = 1> {
  eventId: string;
  type: TType;
  schemaVersion: TVersion;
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
    /**
     * The other authors of a joke told together (#96): each of them gets the bâton too. Absent on
     * a joke with one author, and on every bâton given before #96.
     */
    coAuthorIds?: MemberId[];
  }
>;

/** Cancels a bâton within the undo window. The bâton stays in the log, it just stops counting. */
export type BatonUndone = Envelope<'BatonUndone', { batonId: BatonId; givenEventId: string }>;

/**
 * The rating scale was turned around (schemaVersion 2): 1 is now the worst joke and 5 the best.
 * In schemaVersion 1, the « Indice de Pourritude », 5 was the worst. Version 1 events stay in the
 * log as they are; `ratingOf` reads them on today's scale (docs/adr/0009).
 */
export type RatingSchemaVersion = 1 | 2;

export type JokeRated = Envelope<
  'JokeRated',
  { batonId: BatonId; raterId: MemberId; value: Rating },
  RatingSchemaVersion
>;

export type RatingChanged = Envelope<
  'RatingChanged',
  { batonId: BatonId; raterId: MemberId; value: Rating; previous: Rating },
  RatingSchemaVersion
>;

/** Version of the rating events written today. */
export const RATING_SCHEMA_VERSION = 2 as const;

/** A rating event's value on today's scale (5 = best), whatever version wrote it. */
export function ratingOf(event: Pick<JokeRated, 'schemaVersion'>, value: Rating): Rating {
  return event.schemaVersion >= RATING_SCHEMA_VERSION ? value : ((6 - value) as Rating);
}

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

/**
 * A member chooses what their page shows first: up to three badges pinned in the showcase, and
 * the badge whose title goes under their name. Badges themselves are never recorded: they are
 * computed from the log (achievements.ts). This event only records a choice.
 */
export type ShowcaseChanged = Envelope<
  'ShowcaseChanged',
  { memberId: MemberId; pinned: string[]; title: string | null }
>;

export type DomainEvent =
  | MemberJoined
  | MemberLinked
  | AvatarChanged
  | AvatarRemoved
  | ShowcaseChanged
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
  ShowcaseChanged: 'ShowcaseChanged',
};

export const EVENT_TYPES: readonly EventType[] = Object.values(EVENT_TYPE_NAMES);

export type Rating = 1 | 2 | 3 | 4 | 5;

/** The rating scale: 1 is the worst joke, 5 the best. */
export const RATING_LABELS: Record<Rating, string> = {
  1: 'Nulle à pleurer',
  2: 'Pourrie',
  3: 'Bof',
  4: 'Pas mal',
  5: 'Drôle, en vrai',
};

export function isRating(value: unknown): value is Rating {
  return value === 1 || value === 2 || value === 3 || value === 4 || value === 5;
}
