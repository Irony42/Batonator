import type { BoardRow, TeamAchievementRow } from '@batonator/domain';
import { plural } from '../../format';
import { href } from '../../router';
import { useWords } from '../../themes';
import { Avatar } from '../Avatar';
import { BadgeArt } from '../badges/BadgeArt';
import { StarIcon } from '../Stars';
import { Tally } from '../Tally';

interface Props {
  rows: BoardRow[] | undefined;
  /** Each member's rarest badge, shown next to the name. */
  badges?: TeamAchievementRow[];
  loading: boolean;
  failed: boolean;
  memberId: string;
  /** Row that just received a bâton: lit up for a moment. */
  litRow: string | null;
  onGive: (targetId: string) => void;
}

/** The whole team, most bâtons first, with a + to give one from each row. */
export function Ranking({ rows, badges, loading, failed, memberId, litRow, onGive }: Props) {
  const words = useWords();
  const rarest = new Map(badges?.map((b) => [b.member.id, b.rarest]));
  return (
    <section className="tile tile-ranking" aria-labelledby="ranking-title">
      <h2 id="ranking-title" className="tile-title">
        {words.rankingTitle}
      </h2>
      {loading && <p className="muted">Chargement du tableau…</p>}
      {failed && <p className="error">Le tableau est injoignable.</p>}
      {rows?.length === 0 && <p className="muted">Personne dans l’équipe pour l’instant.</p>}
      <ol className="board">
        {rows?.map((row) => (
          <Row
            key={row.member.id}
            row={row}
            isMe={row.member.id === memberId}
            lit={row.member.id === litRow}
            rarest={rarest.get(row.member.id) ?? null}
            onGive={onGive}
          />
        ))}
      </ol>
    </section>
  );
}

const scrollIntoView = (el: HTMLLIElement | null) =>
  el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });

function Row({
  row,
  isMe,
  lit,
  rarest,
  onGive,
}: {
  row: BoardRow;
  isMe: boolean;
  lit: boolean;
  rarest: TeamAchievementRow['rarest'];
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
        {rarest && (
          <span className="rank-badge" title={`Son badge le plus rare : ${rarest.name}`}>
            <BadgeArt badge={{ ...rarest, tier: 1, secret: false }} size="xs" />
            <span className="sr-only">Badge le plus rare : {rarest.name}</span>
          </span>
        )}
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
