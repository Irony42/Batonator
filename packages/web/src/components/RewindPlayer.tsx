import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../api';
import { href } from '../router';
import { buildSlides, type Slide } from '../rewindSlides';

export function RewindPlayer({ periodKey, memberId }: { periodKey: string; memberId: string }) {
  const rewind = useQuery({
    queryKey: ['rewind', periodKey, memberId],
    queryFn: () => api.rewind(periodKey, memberId),
  });
  if (rewind.isPending) return <p className="muted">Préparation de ton Rewind…</p>;
  if (rewind.isError) {
    return (
      <section className="panel">
        <p className="error">{rewind.error.message}</p>
        <a href={href.rewinds}>Tous les Rewinds</a>
      </section>
    );
  }
  return (
    <div className="stack">
      <a href={href.rewinds} className="back">
        ← Tous les Rewinds
      </a>
      <SlideDeck key={periodKey} slides={buildSlides(rewind.data)} />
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
