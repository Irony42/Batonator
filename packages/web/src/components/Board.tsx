import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RATING_LABELS, type BoardRow, type Rating } from '@batonator/domain';
import { api } from '../api';
import { currentStreak, packProgress } from '../bento';
import { plural, timeAgo, todayUtc } from '../format';
import { href } from '../router';
import { featuredRewind } from '../rewindSlides';
import { useWords } from '../themes';
import { Avatar } from './Avatar';
import { StarIcon, StarsTile } from './Stars';
import { Tally } from './Tally';

interface Props {
  memberId: string;
  /** Row that just received a bâton: lit up for a moment. */
  litRow?: string | null;
  onGive: (targetId: string) => void;
  /** Opens the star form (#56). */
  onStar: () => void;
}

const scrollIntoView = (el: HTMLLIElement | null) =>
  el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });

/** The home page: a bento of tiles, each theme dresses them its own way. */
export function Board({ memberId, litRow = null, onGive, onStar }: Props) {
  const words = useWords();
  const board = useQuery({ queryKey: ['board'], queryFn: api.board, refetchInterval: 15_000 });
  const leader = board.data?.[0]?.received ? board.data[0] : null;

  return (
    <div className="bento">
      <h1 className="sr-only">Le tableau</h1>
      <Hero leader={leader} loading={board.isPending} />
      <Recent memberId={memberId} />

      <section className="tile tile-ranking" aria-labelledby="ranking-title">
        <h2 id="ranking-title" className="tile-title">
          {words.rankingTitle}
        </h2>
        {board.isPending && <p className="muted">Chargement du tableau…</p>}
        {board.isError && <p className="error">Le tableau est injoignable.</p>}
        {board.data?.length === 0 && (
          <p className="muted">Personne dans l’équipe pour l’instant.</p>
        )}
        <ol className="board">
          {board.data?.map((row) => (
            <Row
              key={row.member.id}
              row={row}
              isMe={row.member.id === memberId}
              lit={row.member.id === litRow}
              onGive={onGive}
            />
          ))}
        </ol>
      </section>

      <Streak />
      <RewindTile />
      <StarsTile onGive={onStar} />
    </div>
  );
}

function Hero({ leader, loading }: { leader: BoardRow | null; loading: boolean }) {
  const words = useWords();
  if (loading) return <section className="tile tile-hero" aria-label="Le roi du moment" />;
  if (!leader) {
    return (
      <section className="tile tile-hero" aria-label="Le roi du moment">
        <p className="tile-kicker">{words.heroKicker}</p>
        <p className="hero-empty">{words.heroEmpty}</p>
      </section>
    );
  }
  const pack = packProgress(leader.received);
  return (
    <section className="tile tile-hero" aria-label="Le roi du moment">
      <p className="tile-kicker">{words.heroKicker}</p>
      <div className="hero-head">
        <a href={href.member(leader.member.id)} className="hero-name">
          {leader.member.displayName}
        </a>
        <p className="hero-count">
          <strong>{leader.received}</strong> {leader.received > 1 ? 'bâtons' : 'bâton'}
        </p>
      </div>
      <div className="hero-tally">
        <Tally count={leader.received} />
      </div>
      <div className="hero-pack">
        <span className="pack-dots" aria-hidden="true">
          {[1, 2, 3, 4, 5].map((n) => (
            <span key={n} className={n <= pack.inPack ? 'on' : undefined} />
          ))}
        </span>
        <span>{words.packProgress(pack.inPack, pack.nextPack)}</span>
      </div>
    </section>
  );
}

function Row({
  row,
  isMe,
  lit,
  onGive,
}: {
  row: BoardRow;
  isMe: boolean;
  lit: boolean;
  onGive: (targetId: string) => void;
}) {
  return (
    <li
      ref={lit ? scrollIntoView : undefined}
      className={`board-row${isMe ? ' is-me' : ''}${lit ? ' is-new' : ''}`}
    >
      <span className="board-who">
        <Avatar member={row.member} />
        <a
          href={href.member(row.member.id)}
          className="board-name"
          title={`Voir les blagues de ${row.member.displayName}`}
        >
          {row.member.displayName}
        </a>
        {isMe && <span className="me-tag">toi</span>}
        {row.stars > 0 && (
          <span className="star-count" title={plural(row.stars, 'étoile', 'étoiles')}>
            <StarIcon />
            <span className="sr-only">{plural(row.stars, 'étoile', 'étoiles')}</span>
            <span aria-hidden="true">{row.stars}</span>
          </span>
        )}
      </span>
      <span className="board-tally">
        <Tally count={row.received} />
      </span>
      <span className="board-count" aria-hidden="true">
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
}

function Streak() {
  const words = useWords();
  const calendar = useQuery({ queryKey: ['calendar', ''], queryFn: () => api.calendar(null) });
  const days = calendar.data?.weeks.flat().filter((d) => d !== null) ?? [];
  const streak = currentStreak(days);
  const record = calendar.data?.longestStreak ?? 0;
  return (
    <section className="tile tile-streak" aria-labelledby="streak-title">
      <h2 id="streak-title" className="tile-title">
        {words.streakTitle}
      </h2>
      <p className="streak-value">
        <strong>{streak}</strong> {words.streakUnit(streak)}
      </p>
      <span className="streak-dots" aria-hidden="true">
        {Array.from({ length: 7 }, (_, i) => (
          <span key={i} className={i < Math.min(streak, 7) ? 'on' : undefined} />
        ))}
      </span>
      <p className="tile-note">{words.streakRecord(Math.max(record, streak))}</p>
    </section>
  );
}

function RewindTile() {
  const words = useWords();
  const rewinds = useQuery({ queryKey: ['rewinds'], queryFn: api.rewinds });
  const featured = rewinds.data ? featuredRewind(rewinds.data.months, todayUtc()) : null;
  return (
    <section className="tile tile-rewind" aria-labelledby="rewind-title">
      <h2 id="rewind-title" className="tile-title">
        {words.rewindTitle}
      </h2>
      <p className="rewind-text">
        {featured ? words.rewindReady(featured.label) : words.rewindIdle}
      </p>
      <a href={featured ? href.rewind(featured.key) : href.rewinds} className="tile-cta">
        {words.rewindCta}
        <span aria-hidden="true"> →</span>
      </a>
    </section>
  );
}

const VALUES: Rating[] = [1, 2, 3, 4, 5];

/** The newest bâtons, teller first; the ones I can still rate carry the 1–5 scale (#49). */
function Recent({ memberId }: { memberId: string }) {
  const words = useWords();
  const queryClient = useQueryClient();
  const feed = useQuery({
    queryKey: ['feed'],
    queryFn: () => api.feed(6),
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
          Note de 1 ({RATING_LABELS[1]}) à 5 ({RATING_LABELS[5]}). La moyenne s’affiche après.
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
                <strong>{item.target.displayName}</strong>
                <span className="muted"> · {timeAgo(item.givenAt)}</span>
              </span>
              <span className="feed-quote">« {item.quote} »</span>
              <span className="muted small">
                {plural(item.ratingCount, 'vote', 'votes')} · bâton de {item.giver.displayName}
              </span>
            </a>
            {votable.has(item.id) && (
              <div className="to-rate-scale" role="group" aria-label={`Noter « ${item.quote} »`}>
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
