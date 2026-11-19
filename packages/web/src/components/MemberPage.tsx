import { useQuery } from '@tanstack/react-query';
import { RATING_LABELS } from '@batonator/domain';
import { api } from '../api';
import { formatDay, formatScore, jokeText, plural, timeAgo } from '../format';
import { href } from '../router';
import { JokeCalendar } from './JokeCalendar';
import { Avatar } from './Avatar';
import { ContextLine } from './JokeContext';
import { AvatarControls } from './AvatarEditor';
import { Trophies } from './badges/Trophies';
import { StarIcon } from './Stars';
import { Tally } from './Tally';

/** Everything a member told: their bâtons, newest first. */
interface Props {
  id: string;
  memberId: string;
  onGive: (targetId: string) => void;
  onStar: (targetId: string) => void;
}

export function MemberPage({ id, memberId, onGive, onStar }: Props) {
  const profile = useQuery({
    queryKey: ['member', id, memberId],
    queryFn: () => api.member(id, memberId),
  });

  const calendar = useQuery({
    queryKey: ['calendar', id],
    queryFn: () => api.calendar(id),
  });

  const badges = useQuery({
    queryKey: ['achievements', id],
    queryFn: () => api.achievements(id),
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

  const { member, received, given, selfReported, stars, jokes, starsReceived } = profile.data;
  const isMe = member.id === memberId;

  return (
    <section className="panel member" aria-labelledby="member-title">
      <a href={href.board} className="back">
        ← Tableau
      </a>
      <h1 id="member-title" className="hand member-title">
        <Avatar member={member} size="l" />
        {isMe ? `Tes blagues, ${member.displayName}` : `Les blagues de ${member.displayName}`}
      </h1>
      {badges.data?.title && (
        <p className="member-badge-title">
          <span className="sr-only">Titre : </span>« {badges.data.title.text} »
        </p>
      )}
      {isMe && <AvatarControls member={member} />}
      <div className="member-tally">
        <Tally count={received} />
      </div>
      <div className="row member-give">
        <button type="button" className="btn btn-red" onClick={() => onGive(member.id)}>
          + Mettre un bâton à {member.displayName}
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => onStar(member.id)}>
          + Donner une étoile à {member.displayName}
        </button>
      </div>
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
        <li>
          <strong>{stars}</strong> {stars > 1 ? 'étoiles' : 'étoile'}
        </li>
      </ul>

      {badges.data && <Trophies data={badges.data} isMe={isMe} memberId={memberId} />}

      {starsReceived.length > 0 && (
        <section className="member-stars" aria-labelledby="member-stars-title">
          <h2 id="member-stars-title">{isMe ? 'Tes étoiles' : 'Ses étoiles'}</h2>
          <ul className="member-jokes">
            {starsReceived.map((star) => (
              <li key={star.id} className="member-joke">
                <span className="star-reason">
                  <StarIcon /> {star.reason}
                </span>
                <span className="muted small">
                  {timeAgo(star.givenAt)} · étoile de {star.giver.displayName}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {calendar.data && <JokeCalendar calendar={calendar.data} />}

      {jokes.length === 0 ? (
        <p className="muted">Aucune blague pourrie au compteur. Pour l’instant.</p>
      ) : (
        <ol className="member-jokes">
          {jokes.map((joke) => (
            <li key={joke.id}>
              <a href={href.joke(joke.id)} className="member-joke">
                <ContextLine context={joke.context} />
                <span
                  className={
                    joke.quote === null ? 'member-joke-quote is-secret' : 'member-joke-quote'
                  }
                >
                  {jokeText(joke.quote)}
                </span>
                <span className="muted small">
                  Racontée le {formatDay(joke.jokeDate)} · bâton de {joke.giver.displayName}
                </span>
                <span className="member-joke-rating small">
                  {joke.myRating !== null && (
                    <span className="badge">
                      Ta note {joke.myRating}/5 · {RATING_LABELS[joke.myRating]}
                    </span>
                  )}
                  {joke.secret ? (
                    <span className="muted">Secret défense : pas de note</span>
                  ) : joke.average !== null ? (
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
