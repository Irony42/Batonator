import type { MemberId } from './events.ts';
import { RULES } from './rules.ts';

/** How long the giver can still take a bâton or a star back; 0 for anyone else. */
export function undoMsLeftFor(
  given: { giverId: MemberId; givenAt: string; status: 'active' | 'undone' },
  viewerId: MemberId | null,
  now: Date,
): number {
  if (viewerId !== given.giverId || given.status !== 'active') return 0;
  return Math.max(0, RULES.undoWindowMs - (now.getTime() - Date.parse(given.givenAt)));
}
