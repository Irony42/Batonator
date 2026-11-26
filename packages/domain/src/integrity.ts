import type { DomainEvent, MemberId } from './events.ts';
import { apply, emptyState } from './state.ts';

/**
 * Checks a whole log before trusting it (import, restore): every event replays, no event is
 * duplicated, and every member an event points to joined before. Returns the problems found,
 * in French, empty when the log is sound.
 */
export function verifyLog(events: DomainEvent[]): string[] {
  const state = emptyState();
  const seen = new Set<string>();
  for (const [index, event] of events.entries()) {
    const where = `événement ${index + 1} (${event.type})`;
    if (seen.has(event.eventId)) return [`${where} : identifiant en double.`];
    seen.add(event.eventId);
    const unknown = referencedMembers(event).find((id) => !state.members.has(id));
    if (unknown && event.type !== 'MemberJoined') {
      return [`${where} : membre inconnu ${unknown}.`];
    }
    try {
      apply(state, event);
    } catch (error) {
      return [`${where} : ${(error as Error).message}`];
    }
  }
  return [];
}

function referencedMembers(event: DomainEvent): MemberId[] {
  switch (event.type) {
    case 'MemberJoined':
      return [];
    case 'MemberLinked':
    case 'AvatarChanged':
    case 'AvatarRemoved':
    case 'ShowcaseChanged':
      return [event.data.memberId];
    case 'BatonGiven':
      return [
        event.data.targetId,
        ...(event.data.coAuthorIds ?? []),
        event.data.giverId,
        ...event.data.witnesses,
      ];
    case 'BatonUndone':
    case 'StarUndone':
    case 'JokeHidden':
    case 'JokeRevealed':
    case 'JokeEdited':
      return [event.actorId];
    case 'StarGiven':
      return [event.data.targetId, event.data.giverId];
    case 'JokeRated':
    case 'RatingChanged':
      return [event.data.raterId];
  }
}
