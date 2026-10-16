import type { BatonId, MemberId } from './events.ts';
import { memberView } from './members.ts';
import { canSeeRatingsOf, ratingSummary } from './ratings.ts';
import type { State } from './state.ts';
import { localDateTime } from './time.ts';

/** One line of the spreadsheet export: every bâton, undone ones included. */
export interface ExportRow {
  id: BatonId;
  jokeDate: string;
  /** Paris local time, "YYYY-MM-DD HH:MM". */
  givenAt: string;
  author: string;
  giver: string;
  quote: string;
  context: string;
  witnesses: string;
  votes: number;
  /** Null unless the viewer may see it (voted, or author/giver). */
  average: number | null;
  status: 'active' | 'undone';
}

export function exportRows(state: State, viewerId: MemberId | null): ExportRow[] {
  return [...state.batons.values()]
    .sort((a, b) => a.givenAt.localeCompare(b.givenAt))
    .map((baton) => {
      const summary = ratingSummary(baton);
      return {
        id: baton.id,
        jokeDate: baton.jokeDate,
        givenAt: localDateTime(baton.givenAt),
        author: memberView(state, baton.targetId).displayName,
        giver: memberView(state, baton.giverId).displayName,
        quote: baton.quote,
        context: baton.context,
        witnesses: baton.witnesses.map((id) => memberView(state, id).displayName).join(', '),
        votes: summary.count,
        average: canSeeRatingsOf(baton, viewerId) ? summary.average : null,
        status: baton.status,
      };
    });
}
