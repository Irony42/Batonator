import type { BoardRow } from '@batonator/domain';
import { packProgress } from '../../bento';
import { href } from '../../router';
import { useWords } from '../../themes';
import { Tally } from '../Tally';

export function Hero({ leader, loading }: { leader: BoardRow | null; loading: boolean }) {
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
        <span>
          {pack.complete
            ? words.packFull(pack.nextPack)
            : words.packProgress(pack.inPack, pack.nextPack)}
        </span>
      </div>
    </section>
  );
}
