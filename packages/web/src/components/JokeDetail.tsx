import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RATING_LABELS, RULES, type JokeView, type Rating } from '@batonator/domain';
import { api } from '../api';
import { authorNames, formatDay, formatScore, jokeText, plural, timeAgo } from '../format';
import { href } from '../router';
import { ContextField, TextAreaField } from './GiveForm';
import { ContextBox } from './JokeContext';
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
  const [editing, setEditing] = useState(false);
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
    view.status === 'active' &&
    (memberId === view.target.id ||
      view.coAuthors.some((a) => a.id === memberId) ||
      memberId === view.giver.id);

  return (
    <article className="panel joke" aria-labelledby="joke-quote">
      <a href={href.board} className="back">
        ← Tableau
      </a>
      <h1 className="sr-only">Blague de {authorNames(view)}</h1>
      {editing ? (
        <EditJoke
          view={joke.data}
          memberId={memberId}
          onDone={(view) => {
            if (view) queryClient.setQueryData(['baton', id, memberId], view);
            if (view)
              void queryClient.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'baton' });
            setEditing(false);
          }}
        />
      ) : (
        <>
          <ContextBox context={view.context} />
          <blockquote
            id="joke-quote"
            className={view.quote === null ? 'postit hand is-secret' : 'postit hand'}
          >
            {jokeText(view.quote)}
          </blockquote>
        </>
      )}
      {view.secret && view.quote !== null && (
        <p className="badge secret-badge">
          🤐 Secret défense : seuls l’auteur, la personne qui a mis le bâton et les témoins la
          lisent.
        </p>
      )}
      <p className="muted">
        Blague de{' '}
        {[view.target, ...view.coAuthors].map((author, i, all) => (
          <span key={author.id}>
            {i > 0 && (i === all.length - 1 ? ' et ' : ', ')}
            <a href={href.member(author.id)}>
              <strong>{author.displayName}</strong>
            </a>
          </span>
        ))}{' '}
        · bâton mis par{' '}
        <a href={href.member(view.giver.id)}>
          <strong>{view.giver.displayName}</strong>
        </a>{' '}
        {timeAgo(view.givenAt)} · racontée le {formatDay(view.jokeDate)}
        {view.editedAt && <> · modifiée {timeAgo(view.editedAt)}</>}
      </p>
      {view.witnesses.length > 0 && (
        <p className="muted">Témoins : {view.witnesses.map((w) => w.displayName).join(', ')}</p>
      )}
      {view.status === 'undone' && (
        <p className="error">Ce bâton a été annulé, il ne compte plus.</p>
      )}
      {decides && (
        <p className="row">
          {view.editMsLeft > 0 && !editing && (
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={() => setEditing(true)}
            >
              {/* One inline span: the button is a flex box, which drops a leading space. */}
              <span>
                Modifier la blague
                <span className="muted"> · encore {hoursLeft(view.editMsLeft)}</span>
              </span>
            </button>
          )}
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

      <h2>Note de la blague</h2>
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

/** « 23 h », or « 12 min » in the last hour. */
function hoursLeft(ms: number): string {
  const minutes = Math.ceil(ms / 60_000);
  return minutes >= 60 ? `${Math.floor(minutes / 60)} h` : `${minutes} min`;
}

/** Fixing a typo or a word: the author and the giver have a day (RULES.editWindowMs). */
function EditJoke({
  view,
  memberId,
  onDone,
}: {
  view: JokeView;
  memberId: string;
  onDone: (view: JokeView | null) => void;
}) {
  const [quote, setQuote] = useState(view.quote ?? '');
  const [context, setContext] = useState(view.context ?? '');
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const save = useMutation({
    mutationFn: () => api.editJoke(memberId, view.id, { quote, context }, idempotencyKey),
    onSuccess: (updated) => onDone(updated),
  });
  const tooShort = quote.trim().length < RULES.quoteMin;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!tooShort) save.mutate();
  };
  return (
    <form className="edit-joke" onSubmit={submit} noValidate aria-label="Modifier la blague">
      <ContextField id="edit-context" value={context} onChange={setContext} />
      <TextAreaField
        id="edit-quote"
        label="La blague, mot pour mot"
        value={quote}
        max={RULES.quoteMax}
        onChange={setQuote}
        error={tooShort ? `Écris la blague : ${RULES.quoteMin} caractères au moins.` : null}
      />
      {save.isError && (
        <p className="error" role="alert">
          {save.error.message}
        </p>
      )}
      <div className="row end">
        <button type="button" className="btn btn-ghost" onClick={() => onDone(null)}>
          Annuler
        </button>
        <button type="submit" className="btn btn-red" disabled={save.isPending || tooShort}>
          Enregistrer
        </button>
      </div>
    </form>
  );
}
