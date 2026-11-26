import type { BatonId, MemberId } from './events.ts';
import { memberView } from './members.ts';
import { canReadJoke, canSeeRatingsOf, ratingSummary, SECRET_JOKE_LABEL } from './ratings.ts';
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
  /** The secret label for a secret joke the viewer may not read (#83). */
  quote: string;
  context: string;
  witnesses: string;
  votes: number;
  /** Null unless the viewer may see it (voted, or author). */
  average: number | null;
  status: 'active' | 'undone';
}

export function exportRows(state: State, viewerId: MemberId | null): ExportRow[] {
  return [...state.batons.values()]
    .sort((a, b) => a.givenAt.localeCompare(b.givenAt))
    .map((baton) => {
      const summary = ratingSummary(baton);
      const readable = canReadJoke(baton, viewerId);
      return {
        id: baton.id,
        jokeDate: baton.jokeDate,
        givenAt: localDateTime(baton.givenAt),
        author: baton.authors.map((id) => memberView(state, id).displayName).join(', '),
        giver: memberView(state, baton.giverId).displayName,
        quote: readable ? baton.quote : SECRET_JOKE_LABEL,
        context: readable ? baton.context : '',
        witnesses: baton.witnesses.map((id) => memberView(state, id).displayName).join(', '),
        votes: baton.hidden ? 0 : summary.count,
        average: canSeeRatingsOf(baton, viewerId) ? summary.average : null,
        status: baton.status,
      };
    });
}
