import type { MemberId } from './events.ts';
import type { State } from './state.ts';

// Read models of the team. Plain JSON, no Map.

export interface MemberView {
  id: MemberId;
  displayName: string;
  /** SHA-256 of the profile photo, null for the initials (#72). */
  avatar: string | null;
}

export function memberView(state: State, id: MemberId): MemberView {
  const member = state.members.get(id);
  return { id, displayName: member?.displayName ?? 'Inconnu', avatar: member?.avatarHash ?? null };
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
    .map((m) => ({ id: m.id, displayName: m.displayName, avatar: m.avatarHash ?? null }))
    .sort((a, b) => a.displayName.localeCompare(b.displayName, 'fr'));
}
