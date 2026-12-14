import { RULES, type FeedItem } from '@batonator/domain';
import { authorNames, jokeText, ofName, timeAgo } from '../format';

// The same joke given twice (#101): the server counts its window on its own clock; a minute more
// here, so a bâton at the edge is shown rather than refused without a word.
const WINDOW_MS = RULES.duplicateWindowMs + 60_000;

/** The bâtons any of these authors got lately, newest first: maybe the joke about to be given. */
export function recentFor(feed: FeedItem[], authors: string[], now: number): FeedItem[] {
  return feed.filter(
    (item) =>
      now - Date.parse(item.givenAt) <= WINDOW_MS &&
      [item.target, ...item.coAuthors].some((m) => authors.includes(m.id)),
  );
}

/** « Sam s’est pris un bâton il y a 2 minutes (de Lou) », before a second one is given. */
export function RecentBatons({
  items,
  memberId,
  now,
}: {
  items: FeedItem[];
  memberId: string;
  now: number;
}) {
  if (items.length === 0) return null;
  return (
    <div className="give-recent" role="status">
      <p className="give-recent-title">Déjà au tableau ?</p>
      <ul>
        {items.map((item) => {
          const names = authorNames(item);
          const ago = timeAgo(item.givenAt, new Date(now));
          return (
            <li key={item.id}>
              {item.giver.id === memberId
                ? `Tu as mis un bâton à ${names} ${ago}`
                : `${names} ${item.coAuthors.length > 0 ? 'se sont' : 's’est'} pris un bâton ${ago} (${ofName(item.giver.displayName)})`}{' '}
              : <span className="give-recent-quote">{jokeText(item.quote)}</span>
            </li>
          );
        })}
      </ul>
      <p className="give-recent-hint">Si c’est la même blague, pas besoin d’un deuxième bâton.</p>
    </div>
  );
}
