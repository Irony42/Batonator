import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { timeAgo } from '../format';
import { href } from '../router';
import { useWords } from '../themes';
import { Avatar } from './Avatar';

export function StarIcon({ size = 16 }: { size?: number }) {
  return (
    <svg className="star-icon" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <path
        d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"
        fill="currentColor"
      />
    </svg>
  );
}

/** The board's tile of the latest stars: who made a blunder, and why (#56). */
export function StarsTile({ onGive }: { onGive: () => void }) {
  const words = useWords();
  const stars = useQuery({
    queryKey: ['stars'],
    queryFn: () => api.stars(5),
    refetchInterval: 15_000,
  });
  return (
    <section className="tile tile-stars" aria-labelledby="stars-title">
      <div className="tile-head">
        <h2 id="stars-title" className="tile-title">
          {words.starsTitle}
        </h2>
        <button type="button" className="btn btn-ghost btn-small" onClick={onGive}>
          + Donner une étoile
        </button>
      </div>
      {stars.data?.length === 0 && (
        <p className="muted">Aucune étoile : pas de boulette au compteur. Pour l’instant.</p>
      )}
      <ul className="feed">
        {stars.data?.map((star) => (
          <li key={star.id}>
            <a href={href.member(star.target.id)} className="feed-item">
              <span className="feed-who">
                <Avatar member={star.target} size="s" />
                <strong>{star.target.displayName}</strong>
                <StarIcon />
                <span className="muted"> · {timeAgo(star.givenAt)}</span>
              </span>
              <span className="star-reason">{star.reason}</span>
              <span className="muted small">étoile de {star.giver.displayName}</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
