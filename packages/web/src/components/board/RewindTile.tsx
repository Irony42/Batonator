import { useQuery } from '@tanstack/react-query';
import { api } from '../../api';
import { todayUtc } from '../../format';
import { href } from '../../router';
import { featuredRewind } from '../../rewindSlides';
import { useWords } from '../../themes';

export function RewindTile() {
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
