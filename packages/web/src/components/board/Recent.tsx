import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RATING_LABELS, type Rating } from '@batonator/domain';
import { api } from '../../api';
import { authorNames, jokeText, plural, timeAgo } from '../../format';
import { href } from '../../router';
import { useWords } from '../../themes';
import { Avatar } from '../Avatar';
import { ContextLine } from '../JokeContext';

const VALUES: Rating[] = [1, 2, 3, 4, 5];

/** The newest bâtons, teller first; the ones I can still rate carry the 1–5 scale (#49). */
export function Recent({ memberId }: { memberId: string }) {
  const words = useWords();
  const queryClient = useQueryClient();
  const feed = useQuery({
    queryKey: ['feed', memberId],
    queryFn: () => api.feed(memberId, 6),
    refetchInterval: 15_000,
  });
  const toRate = useQuery({
    queryKey: ['to-rate', memberId],
    queryFn: () => api.toRate(memberId),
    refetchInterval: 15_000,
  });
  const rate = useMutation({
    mutationFn: ({ id, value }: { id: string; value: Rating }) => api.rate(memberId, id, value),
    onSuccess: () => void queryClient.invalidateQueries(),
  });
  const exportCsv = useMutation({ mutationFn: () => api.downloadCsv(memberId) });
  const votable = new Set(toRate.data?.map((j) => j.id));
  const waiting = feed.data?.filter((item) => votable.has(item.id)).length ?? 0;

  return (
    <section className="tile tile-recent" aria-labelledby="feed-title">
      <div className="tile-head">
        <h2 id="feed-title" className="tile-title">
          {words.recentTitle}
        </h2>
        {waiting > 0 && <span className="to-rate-count">{waiting} à noter</span>}
        <button
          type="button"
          className="btn btn-ghost btn-small"
          disabled={exportCsv.isPending}
          onClick={() => exportCsv.mutate()}
        >
          Exporter en CSV
        </button>
      </div>
      {waiting > 0 && (
        <p className="muted small">
          Note de 1 ({RATING_LABELS[1]}) à 5 ({RATING_LABELS[5]}) : plus c’est haut, meilleure est
          la blague. La moyenne s’affiche après.
        </p>
      )}
      {exportCsv.isError && <p className="error">{exportCsv.error.message}</p>}
      {feed.data?.length === 0 && (
        <p className="muted">
          Aucun bâton pour l’instant. La prochaine blague pourrie est pour bientôt.
        </p>
      )}
      <ul className="feed">
        {feed.data?.map((item) => (
          <li key={item.id} className={votable.has(item.id) ? 'is-votable' : undefined}>
            <a href={href.joke(item.id)} className="feed-item">
              {/* The teller first: the joke is theirs; who gave the bâton comes after (#38). */}
              <span className="feed-who">
                <Avatar member={item.target} size="s" />
                <strong>{authorNames(item)}</strong>
                <span className="muted"> · {timeAgo(item.givenAt)}</span>
              </span>
              <ContextLine context={item.context} />
              <span className={item.quote === null ? 'feed-quote is-secret' : 'feed-quote'}>
                {jokeText(item.quote)}
              </span>
              <span className="muted small">
                {plural(item.ratingCount, 'vote', 'votes')} · bâton de {item.giver.displayName}
              </span>
            </a>
            {votable.has(item.id) && (
              <div
                className="to-rate-scale"
                role="group"
                aria-label={`Noter ${jokeText(item.quote)}`}
              >
                {VALUES.map((value) => (
                  <button
                    key={value}
                    type="button"
                    className="to-rate-value hand"
                    aria-label={`${value} sur 5 : ${RATING_LABELS[value]}`}
                    title={RATING_LABELS[value]}
                    disabled={rate.isPending}
                    onClick={() => rate.mutate({ id: item.id, value })}
                  >
                    {value}
                  </button>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
      {rate.isError && (
        <p className="error" role="alert">
          {rate.error.message}
        </p>
      )}
    </section>
  );
}
