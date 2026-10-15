import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { href } from '../router';
import { plural, timeAgo } from '../format';
import { featuredRewind } from '../rewindSlides';
import { todayUtc } from '../format';
import { Avatar } from './Avatar';
import { Tally } from './Tally';
import { ToRate } from './ToRate';

interface Props {
  memberId: string;
  /** Row that just received a bâton: lit up for a moment. */
  litRow?: string | null;
  onGive: (targetId: string) => void;
}

const scrollIntoView = (el: HTMLLIElement | null) =>
  el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });

export function Board({ memberId, litRow = null, onGive }: Props) {
  const board = useQuery({ queryKey: ['board'], queryFn: api.board, refetchInterval: 15_000 });
  const rewinds = useQuery({ queryKey: ['rewinds'], queryFn: api.rewinds });
  const featured = rewinds.data ? featuredRewind(rewinds.data.months, todayUtc()) : null;
  const exportCsv = useMutation({ mutationFn: () => api.downloadCsv(memberId) });
  const feed = useQuery({ queryKey: ['feed'], queryFn: () => api.feed(), refetchInterval: 15_000 });

  return (
    <div className="stack">
      {featured && (
        <a href={href.rewind(featured.key)} className="rewind-banner">
          <span className="hand">Ton Rewind de {featured.label} est prêt</span>
          <span aria-hidden="true">→</span>
        </a>
      )}
      <section className="whiteboard" aria-labelledby="board-title">
        <h1 id="board-title" className="hand board-title">
          Le tableau
        </h1>
        {board.isPending && <p className="muted">Chargement du tableau…</p>}
        {board.isError && <p className="error">Le tableau est injoignable.</p>}
        {board.data?.length === 0 && (
          <p className="muted">Personne dans l’équipe pour l’instant.</p>
        )}
        <ol className="board">
          {board.data?.map((row) => {
            const isMe = row.member.id === memberId;
            return (
              <li
                key={row.member.id}
                ref={row.member.id === litRow ? scrollIntoView : undefined}
                className={`board-row${isMe ? ' is-me' : ''}${row.member.id === litRow ? ' is-new' : ''}`}
              >
                <span className="board-who">
                  <Avatar member={row.member} />
                  <a
                    href={href.member(row.member.id)}
                    className="hand board-name"
                    title={`Voir les blagues de ${row.member.displayName}`}
                  >
                    {row.member.displayName}
                  </a>
                  {isMe && <span className="me-tag">toi</span>}
                </span>
                <span className="board-tally">
                  <Tally count={row.received} />
                </span>
                <span className="hand board-count" aria-hidden="true">
                  {row.received}
                </span>
                <button
                  type="button"
                  className="board-give"
                  aria-label={`Mettre un bâton à ${row.member.displayName}`}
                  title={`Mettre un bâton à ${row.member.displayName}`}
                  onClick={() => onGive(row.member.id)}
                >
                  <span aria-hidden="true">+</span>
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      <ToRate memberId={memberId} />

      <section className="panel" aria-labelledby="feed-title">
        <div className="panel-head">
          <h2 id="feed-title">Derniers bâtons</h2>
          <button
            type="button"
            className="btn btn-ghost btn-small"
            disabled={exportCsv.isPending}
            onClick={() => exportCsv.mutate()}
          >
            Exporter en CSV
          </button>
        </div>
        {exportCsv.isError && <p className="error">{exportCsv.error.message}</p>}
        {feed.data?.length === 0 && (
          <p className="muted">
            Aucun bâton pour l’instant. La prochaine blague pourrie est pour bientôt.
          </p>
        )}
        <ul className="feed">
          {feed.data?.map((item) => (
            <li key={item.id}>
              <a href={href.joke(item.id)} className="feed-item">
                <span className="feed-who">
                  <Avatar member={item.giver} size="s" />
                  <strong>{item.giver.displayName}</strong> →{' '}
                  <Avatar member={item.target} size="s" />
                  <strong>{item.target.displayName}</strong>
                  <span className="muted"> · {timeAgo(item.givenAt)}</span>
                </span>
                <span className="feed-quote">« {item.quote} »</span>
                <span className="muted small">{plural(item.ratingCount, 'vote', 'votes')}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
