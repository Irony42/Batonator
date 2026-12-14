import {
  isRating,
  RATING_SCHEMA_VERSION,
  type AvatarChanged,
  type AvatarRemoved,
  type BatonGiven,
  type BatonId,
  type BatonUndone,
  type DomainEvent,
  type JokeEdited,
  type JokeHidden,
  type JokeRated,
  type JokeRevealed,
  type MemberId,
  type MemberJoined,
  type MemberLinked,
  type RatingChanged,
  type ShowcaseChanged,
  type StarGiven,
  type StarId,
  type StarUndone,
} from './events.ts';
import { ACHIEVEMENT_RULES, isAchievementId, unlockedAchievements } from './achievements.ts';
import { addDays, isValidDay, RULES, utcDay } from './rules.ts';
import { isAuthor, type Baton, type State } from './state.ts';

export type DomainErrorCode =
  | 'VALIDATION'
  | 'UNKNOWN_MEMBER'
  | 'NOT_FOUND'
  | 'FORBIDDEN'
  | 'QUOTA'
  | 'EXPIRED'
  | 'CONFLICT'
  /** Its authors just got a bâton the giver was not shown: maybe the same joke (#101). */
  | 'DUPLICATE';

export interface DomainError {
  code: DomainErrorCode;
  message: string;
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: DomainError };

/** Everything impure a command needs, injected by the caller. */
export interface CommandContext {
  now: Date;
  newId: () => string;
}

const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const fail = (code: DomainErrorCode, message: string): Result<never> => ({
  ok: false,
  error: { code, message },
});

function envelope(ctx: CommandContext, actorId: MemberId) {
  return {
    eventId: ctx.newId(),
    schemaVersion: 1 as const,
    occurredAt: ctx.now.toISOString(),
    actorId,
  };
}

// ---------------------------------------------------------------- members

export interface JoinMemberInput {
  displayName: string;
}

export function joinMember(
  state: State,
  input: JoinMemberInput,
  ctx: CommandContext,
): Result<DomainEvent[]> {
  const displayName = normalizeSpaces(input.displayName);
  if (displayName.length < 1 || displayName.length > RULES.displayNameMax) {
    return fail('VALIDATION', `Le nom doit faire entre 1 et ${RULES.displayNameMax} caractères.`);
  }
  const taken = [...state.members.values()].some(
    (m) => m.displayName.toLocaleLowerCase('fr') === displayName.toLocaleLowerCase('fr'),
  );
  if (taken) return fail('CONFLICT', `« ${displayName} » fait déjà partie de l’équipe.`);

  const memberId = ctx.newId();
  const event: MemberJoined = {
    ...envelope(ctx, memberId),
    type: 'MemberJoined',
    data: { memberId, displayName },
  };
  return ok([event]);
}

// ---------------------------------------------------------------- profile photo (#72)

/** SHA-256, lowercase hex: what the API computes from the uploaded bytes. */
const AVATAR_HASH = /^[0-9a-f]{64}$/;

/** A member changes their own photo: the actor is the member, never someone else. */
export function changeAvatar(
  state: State,
  actorId: MemberId,
  avatarHash: string,
  ctx: CommandContext,
): Result<DomainEvent[]> {
  const member = state.members.get(actorId);
  if (!member) return fail('UNKNOWN_MEMBER', 'Membre inconnu.');
  if (!AVATAR_HASH.test(avatarHash)) return fail('VALIDATION', 'Photo invalide.');
  if (member.avatarHash === avatarHash) return ok([]);
  const event: AvatarChanged = {
    ...envelope(ctx, actorId),
    type: 'AvatarChanged',
    data: { memberId: actorId, avatarHash },
  };
  return ok([event]);
}

export function removeAvatar(
  state: State,
  actorId: MemberId,
  ctx: CommandContext,
): Result<DomainEvent[]> {
  const member = state.members.get(actorId);
  if (!member) return fail('UNKNOWN_MEMBER', 'Membre inconnu.');
  if (!member.avatarHash) return ok([]);
  const event: AvatarRemoved = {
    ...envelope(ctx, actorId),
    type: 'AvatarRemoved',
    data: { memberId: actorId },
  };
  return ok([event]);
}

// ---------------------------------------------------------------- showcase

export interface ShowcaseInput {
  /** Badges pinned on one's page, in order. */
  pinned: string[];
  /** The badge whose title goes under one's name, or null for none. */
  title: string | null;
}

/** Each member chooses their own showcase, among the badges they have unlocked. */
export function changeShowcase(
  state: State,
  actorId: MemberId,
  input: ShowcaseInput,
  ctx: CommandContext,
): Result<DomainEvent[]> {
  const member = state.members.get(actorId);
  if (!member) return fail('UNKNOWN_MEMBER', 'Membre inconnu.');
  const pinned = [...new Set(input.pinned)];
  if (pinned.length > ACHIEVEMENT_RULES.showcaseMax) {
    return fail('VALIDATION', `La vitrine tient ${ACHIEVEMENT_RULES.showcaseMax} badges au plus.`);
  }
  const chosen = input.title === null ? pinned : [...pinned, input.title];
  if (!chosen.every(isAchievementId)) return fail('VALIDATION', 'Badge inconnu.');
  const unlocked = unlockedAchievements(state, actorId, ctx.now);
  if (!chosen.every((id) => unlocked.has(id))) {
    return fail('FORBIDDEN', 'Ce badge n’est pas encore débloqué.');
  }
  const current = member.showcase;
  if (current && current.title === input.title && current.pinned.join('|') === pinned.join('|')) {
    return ok([]);
  }
  const event: ShowcaseChanged = {
    ...envelope(ctx, actorId),
    type: 'ShowcaseChanged',
    data: { memberId: actorId, pinned, title: input.title },
  };
  return ok([event]);
}

// ---------------------------------------------------------------- sign-in accounts

/** Who signed in, as told by the identity provider. */
export interface Account {
  accountId: string;
  email: string;
}

/** "C'est moi": ties a sign-in account to an existing member. */
export function linkAccount(
  state: State,
  account: Account,
  memberId: MemberId,
  ctx: CommandContext,
): Result<DomainEvent[]> {
  const invalid = checkAccount(state, account);
  if (invalid) return invalid;
  const member = state.members.get(memberId);
  if (!member) return fail('NOT_FOUND', 'Membre introuvable.');
  if (member.accountId) {
    return fail('CONFLICT', `« ${member.displayName} » est déjà relié à un autre compte.`);
  }
  const event: MemberLinked = {
    ...envelope(ctx, memberId),
    type: 'MemberLinked',
    data: { memberId, accountId: account.accountId, email: account.email.trim() },
  };
  return ok([event]);
}

/** A newcomer joins the team and links their account in one go. */
export function joinWithAccount(
  state: State,
  account: Account,
  input: JoinMemberInput,
  ctx: CommandContext,
): Result<DomainEvent[]> {
  const invalid = checkAccount(state, account);
  if (invalid) return invalid;
  const joined = joinMember(state, input, ctx);
  if (!joined.ok) return joined;
  const memberId = (joined.value[0] as MemberJoined).data.memberId;
  const linked: MemberLinked = {
    ...envelope(ctx, memberId),
    type: 'MemberLinked',
    data: { memberId, accountId: account.accountId, email: account.email.trim() },
  };
  return ok([...joined.value, linked]);
}

function checkAccount(state: State, account: Account): Result<never> | null {
  if (!account.accountId.trim() || !account.email.trim()) {
    return fail('VALIDATION', 'Compte de connexion incomplet.');
  }
  if (state.accounts.has(account.accountId)) {
    return fail('CONFLICT', 'Ce compte est déjà relié à un membre.');
  }
  return null;
}

// ---------------------------------------------------------------- bâtons

export interface GiveBatonInput {
  targetId: MemberId;
  /** The other authors of a joke told together (#96). */
  coAuthorIds?: MemberId[];
  quote: string;
  context?: string;
  /** YYYY-MM-DD; defaults to today (UTC). */
  jokeDate?: string;
  witnesses?: MemberId[];
  /** Secret défense (#83): the joke is hidden right away. */
  secret?: boolean;
  /**
   * The same joke given twice (#101): the recent bâtons of these authors the form showed the giver,
   * who chose to give anyway. Sent, it makes any other recent one refuse the bâton. Clients that
   * do not send it (scripts, the API's own tests) skip the check.
   */
  shownRecent?: BatonId[];
}

export function giveBaton(
  state: State,
  giverId: MemberId,
  input: GiveBatonInput,
  ctx: CommandContext,
): Result<DomainEvent[]> {
  if (!state.members.has(giverId)) return fail('UNKNOWN_MEMBER', 'Membre inconnu.');
  if (!state.members.has(input.targetId)) {
    return fail('NOT_FOUND', 'La personne visée ne fait pas partie de l’équipe.');
  }
  // A joke told together (#96): every author gets the bâton, the first one named leads.
  const coAuthorIds = [...new Set(input.coAuthorIds ?? [])].filter((id) => id !== input.targetId);
  const authors = [input.targetId, ...coAuthorIds];
  if (authors.length > RULES.maxAuthors) {
    return fail('VALIDATION', `${RULES.maxAuthors} auteurs au maximum pour une même blague.`);
  }
  if (coAuthorIds.some((id) => !state.members.has(id))) {
    return fail('NOT_FOUND', 'Un des auteurs ne fait pas partie de l’équipe.');
  }

  const text = checkJokeText(input);
  if (!text.ok) return text;
  const { quote, context } = text.value;

  const today = utcDay(ctx.now);
  const jokeDate = input.jokeDate ?? today;
  if (!isValidDay(jokeDate)) return fail('VALIDATION', 'Date de blague invalide.');
  if (jokeDate > today) return fail('VALIDATION', 'Une blague ne peut pas être dans le futur.');
  if (jokeDate < addDays(today, -RULES.backdateDays)) {
    return fail(
      'EXPIRED',
      `Trop tard : une blague se signale dans les ${RULES.backdateDays} jours.`,
    );
  }

  const witnesses = [...new Set(input.witnesses ?? [])];
  if (witnesses.length > RULES.maxWitnesses) {
    return fail('VALIDATION', `${RULES.maxWitnesses} témoins au maximum.`);
  }
  if (witnesses.some((id) => !state.members.has(id))) {
    return fail('VALIDATION', 'Un témoin ne fait pas partie de l’équipe.');
  }
  if (witnesses.some((id) => authors.includes(id))) {
    return fail('VALIDATION', 'L’auteur de la blague ne peut pas être son propre témoin.');
  }

  const quota = checkQuotas(state, giverId, authors, today);
  if (!quota.ok) return quota;

  if (input.shownRecent) {
    const shown = new Set(input.shownRecent);
    const unseen = recentBatonsOf(state, authors, ctx.now).find((b) => !shown.has(b.id));
    if (unseen) {
      const names = unseen.authors.map((id) => displayName(state, id)).join(' et ');
      const took = unseen.authors.length > 1 ? 'viennent' : 'vient';
      const from = unseen.giverId === giverId ? 'toi' : displayName(state, unseen.giverId);
      return fail(
        'DUPLICATE',
        `${names} ${took} de prendre un bâton de ${from}. C’est la même blague ?`,
      );
    }
  }

  const event: BatonGiven = {
    ...envelope(ctx, giverId),
    type: 'BatonGiven',
    data: {
      batonId: ctx.newId(),
      targetId: input.targetId,
      giverId,
      quote,
      context,
      jokeDate,
      witnesses,
      // Left out for one author: the event keeps the shape it always had.
      ...(coAuthorIds.length > 0 ? { coAuthorIds } : {}),
    },
  };
  if (!input.secret) return ok([event]);
  const hidden: JokeHidden = {
    ...envelope(ctx, giverId),
    type: 'JokeHidden',
    data: { batonId: event.data.batonId },
  };
  return ok([event, hidden]);
}

function checkQuotas(
  state: State,
  giverId: MemberId,
  authors: MemberId[],
  today: string,
): Result<true> {
  let givenToOthers = 0;
  const givenTo = new Map<MemberId, number>();
  const received = new Map<MemberId, number>();
  for (const baton of state.batons.values()) {
    if (baton.status !== 'active' || utcDay(baton.givenAt) !== today) continue;
    if (baton.giverId === giverId && baton.authors.some((a) => a !== giverId)) givenToOthers += 1;
    for (const author of baton.authors) {
      if (baton.giverId === giverId) givenTo.set(author, (givenTo.get(author) ?? 0) + 1);
      received.set(author, (received.get(author) ?? 0) + 1);
    }
  }

  // One joke counts once in the giver's day, even when it has several authors (#96).
  if (authors.some((a) => a !== giverId) && givenToOthers >= RULES.maxGivenPerDay) {
    return fail('QUOTA', `Tu as déjà mis ${RULES.maxGivenPerDay} bâtons aujourd’hui.`);
  }
  for (const author of authors) {
    const fromGiver = givenTo.get(author) ?? 0;
    if (author === giverId) {
      if (fromGiver >= RULES.maxSelfPerDay) {
        return fail('QUOTA', `Auto-dénonciation limitée à ${RULES.maxSelfPerDay} par jour.`);
      }
    } else if (fromGiver >= RULES.maxPerGiverAndTargetPerDay) {
      return fail(
        'QUOTA',
        authors.length > 1
          ? `Tu as déjà mis ${RULES.maxPerGiverAndTargetPerDay} bâtons à ${displayName(state, author)} aujourd’hui.`
          : `Tu as déjà mis ${RULES.maxPerGiverAndTargetPerDay} bâtons à cette personne aujourd’hui.`,
      );
    }
    if ((received.get(author) ?? 0) >= RULES.maxReceivedPerDay) {
      return fail(
        'QUOTA',
        authors.length > 1
          ? `${displayName(state, author)} a déjà reçu ${RULES.maxReceivedPerDay} bâtons aujourd’hui. Laissez-la respirer.`
          : `Cette personne a déjà reçu ${RULES.maxReceivedPerDay} bâtons aujourd’hui. Laissez-la respirer.`,
      );
    }
  }
  return ok(true);
}

/** Active bâtons any of these authors got within the duplicate window (#101), newest first. */
export function recentBatonsOf(state: State, authors: MemberId[], now: Date): Baton[] {
  const since = now.getTime() - RULES.duplicateWindowMs;
  return [...state.batons.values()]
    .filter(
      (b) =>
        b.status === 'active' &&
        Date.parse(b.givenAt) >= since &&
        b.authors.some((a) => authors.includes(a)),
    )
    .sort((a, b) => b.givenAt.localeCompare(a.givenAt));
}

function displayName(state: State, id: MemberId): string {
  return state.members.get(id)?.displayName ?? 'Quelqu’un';
}

export function undoBaton(
  state: State,
  actorId: MemberId,
  batonId: BatonId,
  ctx: CommandContext,
): Result<DomainEvent[]> {
  const found = findActiveBaton(state, batonId);
  if (!found.ok) return found;
  const baton = found.value;
  const refused = checkUndo(baton, actorId, ctx, {
    notGiver: 'Seule la personne qui a mis le bâton peut l’annuler.',
    tooLate: 'Trop tard pour annuler : le bâton est planté.',
  });
  if (refused) return refused;
  const event: BatonUndone = {
    ...envelope(ctx, actorId),
    type: 'BatonUndone',
    data: { batonId, givenEventId: baton.givenEventId },
  };
  return ok([event]);
}

/** The same limits when a joke is given and when it is edited. */
function checkJokeText(input: {
  quote: string;
  context?: string;
}): Result<{ quote: string; context: string }> {
  const quote = input.quote.trim();
  if (quote.length < RULES.quoteMin || quote.length > RULES.quoteMax) {
    return fail(
      'VALIDATION',
      `La blague doit faire entre ${RULES.quoteMin} et ${RULES.quoteMax} caractères.`,
    );
  }
  const context = (input.context ?? '').trim();
  if (context.length > RULES.contextMax) {
    return fail('VALIDATION', `Le contexte ne doit pas dépasser ${RULES.contextMax} caractères.`);
  }
  return ok({ quote, context });
}

// ---------------------------------------------------------------- editing

export interface EditJokeInput {
  quote: string;
  /** Leaving it out clears the context, like an empty field in the form. */
  context?: string;
}

/** The author or the giver fixes the joke's text or context, within a day of the bâton. */
export function editJoke(
  state: State,
  actorId: MemberId,
  batonId: BatonId,
  input: EditJokeInput,
  ctx: CommandContext,
): Result<DomainEvent[]> {
  const found = findActiveBaton(state, batonId);
  if (!found.ok) return found;
  const baton = found.value;
  if (!isAuthor(baton, actorId) && actorId !== baton.giverId) {
    return fail(
      'FORBIDDEN',
      'Seuls l’auteur de la blague et la personne qui a mis le bâton peuvent la modifier.',
    );
  }
  if (ctx.now.getTime() - Date.parse(baton.givenAt) > RULES.editWindowMs) {
    return fail('EXPIRED', 'Trop tard pour modifier : une blague se corrige dans la journée.');
  }
  const text = checkJokeText(input);
  if (!text.ok) return text;
  const { quote, context } = text.value;
  if (quote === baton.quote && context === baton.context) return ok([]);
  const event: JokeEdited = {
    ...envelope(ctx, actorId),
    type: 'JokeEdited',
    data: { batonId, quote, context },
  };
  return ok([event]);
}

// ---------------------------------------------------------------- secret défense (#83)

/** The author or the giver hides a joke. Nobody else: a witness reads it but does not decide. */
export function hideJoke(
  state: State,
  actorId: MemberId,
  batonId: BatonId,
  ctx: CommandContext,
): Result<DomainEvent[]> {
  return setSecret(state, actorId, batonId, true, ctx);
}

/** The author or the giver lifts the secret, whoever of them set it. */
export function revealJoke(
  state: State,
  actorId: MemberId,
  batonId: BatonId,
  ctx: CommandContext,
): Result<DomainEvent[]> {
  return setSecret(state, actorId, batonId, false, ctx);
}

function setSecret(
  state: State,
  actorId: MemberId,
  batonId: BatonId,
  hidden: boolean,
  ctx: CommandContext,
): Result<DomainEvent[]> {
  const found = findActiveBaton(state, batonId);
  if (!found.ok) return found;
  const baton = found.value;
  if (!isAuthor(baton, actorId) && actorId !== baton.giverId) {
    return fail(
      'FORBIDDEN',
      'Seuls l’auteur de la blague et la personne qui a mis le bâton décident du secret défense.',
    );
  }
  if (baton.hidden === hidden) return ok([]);
  const event: JokeHidden | JokeRevealed = hidden
    ? { ...envelope(ctx, actorId), type: 'JokeHidden', data: { batonId } }
    : { ...envelope(ctx, actorId), type: 'JokeRevealed', data: { batonId } };
  return ok([event]);
}

// ---------------------------------------------------------------- stars

export interface GiveStarInput {
  targetId: MemberId;
  /** Why: the blunder, e.g. "Laissé tourner le cluster de test tout le week-end". */
  reason: string;
}

/** A star for a blunder (#56). No vote and no quota: owning up is allowed, like for bâtons. */
export function giveStar(
  state: State,
  giverId: MemberId,
  input: GiveStarInput,
  ctx: CommandContext,
): Result<DomainEvent[]> {
  if (!state.members.has(giverId)) return fail('UNKNOWN_MEMBER', 'Membre inconnu.');
  if (!state.members.has(input.targetId)) {
    return fail('NOT_FOUND', 'La personne visée ne fait pas partie de l’équipe.');
  }
  const reason = input.reason.trim();
  if (reason.length < RULES.starReasonMin || reason.length > RULES.starReasonMax) {
    return fail(
      'VALIDATION',
      `Le pourquoi doit faire entre ${RULES.starReasonMin} et ${RULES.starReasonMax} caractères.`,
    );
  }
  const event: StarGiven = {
    ...envelope(ctx, giverId),
    type: 'StarGiven',
    data: { starId: ctx.newId(), targetId: input.targetId, giverId, reason },
  };
  return ok([event]);
}

export function undoStar(
  state: State,
  actorId: MemberId,
  starId: StarId,
  ctx: CommandContext,
): Result<DomainEvent[]> {
  const star = state.stars.get(starId);
  if (!star || star.status !== 'active') return fail('NOT_FOUND', 'Étoile introuvable.');
  const refused = checkUndo(star, actorId, ctx, {
    notGiver: 'Seule la personne qui a donné l’étoile peut l’annuler.',
    tooLate: 'Trop tard pour annuler : l’étoile brille déjà.',
  });
  if (refused) return refused;
  const event: StarUndone = {
    ...envelope(ctx, actorId),
    type: 'StarUndone',
    data: { starId, givenEventId: star.givenEventId },
  };
  return ok([event]);
}

/** Only the giver takes a bâton or a star back, and only within the undo window. */
function checkUndo(
  given: { giverId: MemberId; givenAt: string },
  actorId: MemberId,
  ctx: CommandContext,
  messages: { notGiver: string; tooLate: string },
): Result<never> | null {
  if (given.giverId !== actorId) return fail('FORBIDDEN', messages.notGiver);
  if (ctx.now.getTime() - Date.parse(given.givenAt) > RULES.undoWindowMs) {
    return fail('EXPIRED', messages.tooLate);
  }
  return null;
}

// ---------------------------------------------------------------- ratings

export function rateJoke(
  state: State,
  raterId: MemberId,
  batonId: BatonId,
  value: unknown,
  ctx: CommandContext,
): Result<DomainEvent[]> {
  if (!state.members.has(raterId)) return fail('UNKNOWN_MEMBER', 'Membre inconnu.');
  if (!isRating(value)) return fail('VALIDATION', 'La note va de 1 à 5.');
  const found = findActiveBaton(state, batonId);
  if (!found.ok) return found;
  const baton = found.value;

  const reason = cannotRateReason(baton, raterId, ctx.now);
  if (reason) return fail(reason.code, reason.message);

  const previous = baton.ratings.get(raterId);
  if (previous === value) return ok([]);

  const head = { ...envelope(ctx, raterId), schemaVersion: RATING_SCHEMA_VERSION };
  const event: JokeRated | RatingChanged =
    previous === undefined
      ? { ...head, type: 'JokeRated', data: { batonId, raterId, value } }
      : { ...head, type: 'RatingChanged', data: { batonId, raterId, value, previous } };
  return ok([event]);
}

/** Why a member may not rate a joke, or null if they may. Shared with the read side. */
export function cannotRateReason(baton: Baton, raterId: MemberId, now: Date): DomainError | null {
  if (baton.status !== 'active') return { code: 'NOT_FOUND', message: 'Bâton annulé.' };
  if (baton.hidden) {
    return { code: 'FORBIDDEN', message: 'Blague classée secret défense : on ne la note pas.' };
  }
  if (isAuthor(baton, raterId)) {
    return { code: 'FORBIDDEN', message: 'On ne note pas sa propre blague. Plaide plutôt.' };
  }
  if (now.getTime() - Date.parse(baton.givenAt) > RULES.ratingWindowMs) {
    return { code: 'EXPIRED', message: 'Le vote est clos pour cette blague (30 jours).' };
  }
  return null;
}

function findActiveBaton(state: State, batonId: BatonId): Result<Baton> {
  const baton = state.batons.get(batonId);
  if (!baton || baton.status !== 'active') return fail('NOT_FOUND', 'Bâton introuvable.');
  return ok(baton);
}

function normalizeSpaces(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}
