import { useQuery } from '@tanstack/react-query';
import { RATING_LABELS } from '@batonator/domain';
import { api } from '../api';
import { formatDay, formatScore, plural } from '../format';
import { href } from '../router';
import { JokeCalendar } from './JokeCalendar';
import { Avatar } from './Avatar';
import { Tally } from './Tally';

/** Everything a member told: their bâtons, newest first. */
interface Props {
  id: string;
  memberId: string;
  onGive: (targetId: string) => void;
}

export function MemberPage({ id, memberId, onGive }: Props) {
  const profile = useQuery({
    queryKey: ['member', id, memberId],
    queryFn: () => api.member(id, memberId),
  });

  const calendar = useQuery({
    queryKey: ['calendar', id],
    queryFn: () => api.calendar(id),
  });

  if (profile.isPending) return <p className="muted">Chargement…</p>;
  if (profile.isError) {
    return (
      <section className="panel">
        <p className="error">{profile.error.message}</p>
        <a href={href.board}>Retour au tableau</a>
      </section>
    );
  }

  const { member, received, given, selfReported, jokes } = profile.data;
  const isMe = member.id === memberId;

  return (
    <section className="panel member" aria-labelledby="member-title">
      <a href={href.board} className="back">
        ← Tableau
      </a>
      <h1 id="member-title" className="hand member-title">
        <Avatar member={member} />
        {isMe ? `Tes blagues, ${member.displayName}` : `Les blagues de ${member.displayName}`}
      </h1>
      <div className="member-tally">
        <Tally count={received} />
      </div>
      <button type="button" className="btn btn-red member-give" onClick={() => onGive(member.id)}>
        + Mettre un bâton à {member.displayName}
      </button>
      <ul className="member-stats" aria-label="Compteurs">
        <li>
          <strong>{received}</strong> {received > 1 ? 'bâtons reçus' : 'bâton reçu'}
        </li>
        <li>
          <strong>{given}</strong> {given > 1 ? 'bâtons donnés' : 'bâton donné'}
        </li>
        <li>
          <strong>{selfReported}</strong>{' '}
          {selfReported > 1 ? 'auto-dénonciations' : 'auto-dénonciation'}
        </li>
      </ul>

      {calendar.data && <JokeCalendar calendar={calendar.data} />}

      {jokes.length === 0 ? (
        <p className="muted">Aucune blague pourrie au compteur. Pour l’instant.</p>
      ) : (
        <ol className="member-jokes">
          {jokes.map((joke) => (
            <li key={joke.id}>
              <a href={href.joke(joke.id)} className="member-joke">
                <span className="member-joke-quote">« {joke.quote} »</span>
                <span className="muted small">
                  Racontée le {formatDay(joke.jokeDate)} · bâton de {joke.giver.displayName}
                </span>
                <span className="member-joke-rating small">
                  {joke.myRating !== null && (
                    <span className="badge">
                      Ta note {joke.myRating}/5 · {RATING_LABELS[joke.myRating]}
                    </span>
                  )}
                  {joke.average !== null ? (
                    <span>
                      Moyenne {formatScore(joke.average)}/5 ·{' '}
                      {plural(joke.ratingCount, 'vote', 'votes')}
                    </span>
                  ) : (
                    <span className="muted">
                      {plural(joke.ratingCount, 'vote', 'votes')} · note-la pour voir la moyenne
                    </span>
                  )}
                </span>
              </a>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
