import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RATING_LABELS, type Rating } from '@batonator/domain';
import { api } from '../api';
import { formatDay, formatScore, plural, timeAgo } from '../format';
import { href } from '../router';
import { RatingScale } from './RatingScale';

export function JokeDetail({ id, memberId }: { id: string; memberId: string }) {
  const queryClient = useQueryClient();
  const joke = useQuery({
    queryKey: ['baton', id, memberId],
    queryFn: () => api.baton(id, memberId),
  });
  const rate = useMutation({
    mutationFn: (value: Rating) => api.rate(memberId, id, value),
    onSuccess: (view) => {
      queryClient.setQueryData(['baton', id, memberId], view);
      void queryClient.invalidateQueries({ queryKey: ['top'] });
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
    },
  });

  if (joke.isPending) return <p className="muted">Chargement…</p>;
  if (joke.isError) {
    return (
      <section className="panel">
        <p className="error">{joke.error.message}</p>
        <a href={href.board}>Retour au tableau</a>
      </section>
    );
  }

  const view = joke.data;
  const ratings = view.ratings;
  const max = ratings ? Math.max(1, ...ratings.histogram) : 1;

  return (
    <article className="panel joke" aria-labelledby="joke-quote">
      <a href={href.board} className="back">
        ← Tableau
      </a>
      <h1 className="sr-only">Blague de {view.target.displayName}</h1>
      <blockquote id="joke-quote" className="postit hand">
        « {view.quote} »
      </blockquote>
      <p className="muted">
        Blague de{' '}
        <a href={href.member(view.target.id)}>
          <strong>{view.target.displayName}</strong>
        </a>{' '}
        · bâton mis par{' '}
        <a href={href.member(view.giver.id)}>
          <strong>{view.giver.displayName}</strong>
        </a>{' '}
        {timeAgo(view.givenAt)} · racontée le {formatDay(view.jokeDate)}
      </p>
      {view.context && <p className="joke-context">Contexte : {view.context}</p>}
      {view.witnesses.length > 0 && (
        <p className="muted">Témoins : {view.witnesses.map((w) => w.displayName).join(', ')}</p>
      )}
      {view.status === 'undone' && (
        <p className="error">Ce bâton a été annulé, il ne compte plus.</p>
      )}

      <h2>Indice de Pourritude</h2>
      {view.cannotRate ? (
        <p className="muted">{view.cannotRate}</p>
      ) : (
        <RatingScale
          value={view.myRating}
          disabled={rate.isPending}
          onRate={(v) => rate.mutate(v)}
        />
      )}
      {rate.isError && <p className="error">{rate.error.message}</p>}

      {ratings ? (
        <div className="ratings">
          <p>
            Moyenne{' '}
            <strong className="big">
              {ratings.average === null ? '—' : formatScore(ratings.average)}
            </strong>{' '}
            · {plural(ratings.count, 'vote', 'votes')}
            {view.score !== null && (
              <span className="muted"> · score de classement {formatScore(view.score)}</span>
            )}
          </p>
          <ul className="histogram" aria-label="Répartition des notes">
            {ratings.histogram.map((count, i) => (
              <li key={i}>
                <span className="histogram-label">
                  {i + 1} · {RATING_LABELS[(i + 1) as Rating]}
                </span>
                <span className="histogram-bar" style={{ width: `${(count / max) * 100}%` }} />
                <span className="histogram-count">{count}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="muted">La moyenne s’affiche après ton vote, pour ne pas suivre le groupe.</p>
      )}
    </article>
  );
}
