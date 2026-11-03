import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RATING_LABELS, type Rating } from '@batonator/domain';
import { api } from '../api';
import { formatDay, formatScore, jokeText, plural, timeAgo } from '../format';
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
  const secret = useMutation({
    mutationFn: (hidden: boolean) => api.setSecret(memberId, id, hidden),
    onSuccess: (view) => {
      queryClient.setQueryData(['baton', id, memberId], view);
      void queryClient.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'baton' });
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
  // Only the author and the giver decide on the secret (#83).
  const decides =
    view.status === 'active' && (memberId === view.target.id || memberId === view.giver.id);

  return (
    <article className="panel joke" aria-labelledby="joke-quote">
      <a href={href.board} className="back">
        ← Tableau
      </a>
      <h1 className="sr-only">Blague de {view.target.displayName}</h1>
      <blockquote
        id="joke-quote"
        className={view.quote === null ? 'postit hand is-secret' : 'postit hand'}
      >
        {jokeText(view.quote)}
      </blockquote>
      {view.secret && view.quote !== null && (
        <p className="badge secret-badge">
          🤐 Secret défense : seuls l’auteur, la personne qui a mis le bâton et les témoins la
          lisent.
        </p>
      )}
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
      {decides && (
        <p>
          <button
            type="button"
            className="btn btn-ghost btn-small"
            disabled={secret.isPending}
            onClick={() => secret.mutate(!view.secret)}
          >
            {view.secret ? 'Lever le secret défense' : 'Classer secret défense 🤐'}
          </button>
        </p>
      )}
      {secret.isError && <p className="error">{secret.error.message}</p>}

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

      {view.secret ? null : ratings ? (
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
