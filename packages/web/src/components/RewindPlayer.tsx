import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { ofName } from '../format';
import { href } from '../router';
import { buildSlides, type Slide } from '../rewindSlides';
import { RewindShare } from './RewindShare';
import { ContextBox } from './JokeContext';

/** Your Rewind, or a colleague's (`ownerId`) opened from the link they shared. */
export function RewindPlayer({
  periodKey,
  memberId,
  ownerId,
}: {
  periodKey: string;
  memberId: string;
  ownerId?: string;
}) {
  const of = ownerId && ownerId !== memberId ? ownerId : undefined;
  const rewind = useQuery({
    queryKey: ['rewind', periodKey, memberId, of ?? null],
    queryFn: () => api.rewind(periodKey, memberId, of),
  });
  if (rewind.isPending) return <p className="muted">Préparation du Rewind…</p>;
  if (rewind.isError) {
    return (
      <section className="panel">
        <p className="error">{rewind.error.message}</p>
        <a href={href.rewinds}>Tous les Rewinds</a>
      </section>
    );
  }
  const own = !of;
  return (
    <div className="stack">
      <a href={href.rewinds} className="back">
        ← Tous les Rewinds
      </a>
      {!own && (
        <p className="rewind-owner">
          Le Rewind {ofName(rewind.data.member.displayName)} · {rewind.data.period.label}
        </p>
      )}
      <SlideDeck key={`${periodKey}-${of ?? ''}`} slides={buildSlides(rewind.data, own)} />
      <RewindShare rewind={rewind.data} own={own} />
    </div>
  );
}

/** One slide at a time: buttons, arrow keys, and a replay at the end. */
export function SlideDeck({ slides }: { slides: Slide[] }) {
  const [index, setIndex] = useState(0);
  const slide = slides[index]!;
  const last = index === slides.length - 1;
  const go = (next: number) => setIndex(Math.min(slides.length - 1, Math.max(0, next)));

  // Arrow keys work anywhere on the page: Safari does not focus a clicked button, so a
  // listener on the deck itself would miss them after "Suivant".
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (event.key === 'ArrowRight') setIndex((i) => Math.min(slides.length - 1, i + 1));
      if (event.key === 'ArrowLeft') setIndex((i) => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [slides.length]);

  return (
    <section className={`deck tone-${index % 5}`} role="region" aria-label="Rewind">
      <ol className="deck-progress" aria-hidden="true">
        {slides.map((s, i) => (
          <li key={s.id} className={i <= index ? 'done' : ''} />
        ))}
      </ol>
      <div className="slide" aria-live="polite">
        <p className="slide-kicker">{slide.kicker}</p>
        <h1 className="slide-title hand">{slide.title}</h1>
        {slide.big && <p className="slide-big hand">{slide.big}</p>}
        {slide.quote && (
          <figure className="slide-quote">
            <ContextBox context={slide.quote.context} />
            <blockquote className="hand">« {slide.quote.text} »</blockquote>
            <figcaption>{slide.quote.meta}</figcaption>
          </figure>
        )}
        {slide.lines.map((line) => (
          <p key={line} className="slide-line">
            {line}
          </p>
        ))}
      </div>
      <div className="deck-nav">
        <button
          type="button"
          className="btn btn-ghost"
          disabled={index === 0}
          onClick={() => go(index - 1)}
        >
          Précédent
        </button>
        <span className="deck-count">
          Diapo {index + 1} sur {slides.length}
        </span>
        <button type="button" className="btn" onClick={() => (last ? setIndex(0) : go(index + 1))}>
          {last ? 'Rejouer' : 'Suivant'}
        </button>
      </div>
    </section>
  );
}
