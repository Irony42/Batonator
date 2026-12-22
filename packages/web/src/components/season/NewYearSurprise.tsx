import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { setColorMode, useColorModeAttribute, type Theme } from '../../colorMode';
import { Firework, useFireworks, useReducedMotion } from './fireworks';
import { seeded } from './seeded';

const LOOKS: { mode: Theme; name: string; line: string }[] = [
  { mode: 'dark', name: 'Minuit doré', line: 'La nuit, l’or et les feux d’artifice' },
  { mode: 'light', name: 'Champagne', line: 'Le jour, la nacre et les bulles' },
];

interface Props {
  year: number;
  /** `keep`: the New Year theme stays; otherwise back to the reader's own theme. */
  onClose: (keep: boolean) => void;
}

/**
 * The New Year's welcome, once a year on the first visit of January: a countdown, « 2027 » in
 * fireworks, then the choice of a look for the month (dark « Minuit doré » or light « Champagne »,
 * the theme's two modes) or the reader's usual theme.
 */
export function NewYearSurprise({ year, onClose }: Props) {
  const reduced = useReducedMotion();
  const [count, setCount] = useState(reduced ? 0 : 3);
  const revealed = count === 0;
  const mode = useColorModeAttribute();
  const enter = useRef<HTMLButtonElement>(null);
  const skip = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (count === 0) return;
    const timer = setTimeout(() => setCount(count - 1), 1000);
    return () => clearTimeout(timer);
  }, [count]);

  useEffect(() => {
    (revealed ? enter : skip).current?.focus();
  }, [revealed]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const bursts = useFireworks({
    salvo: [0, 250, 600, 900, 1300, 1800, 2400],
    every: 1800,
    area: { top: 6, bottom: 40 },
    enabled: revealed && !reduced,
  });

  const confetti = useMemo(() => {
    const r = seeded(year);
    return Array.from({ length: 70 }, (_, i) => ({
      id: i,
      style: {
        left: `${r() * 100}%`,
        '--confetti-width': `${6 + r() * 8}px`,
        animationDuration: `${4 + r() * 4}s`,
        animationDelay: `${r() * 2.5}s`,
      } as CSSProperties,
    }));
  }, [year]);

  return (
    <div
      className={revealed ? 'ny ny-revealed' : 'ny'}
      role="dialog"
      aria-modal="true"
      aria-labelledby="ny-title"
    >
      <div className="ny-night" aria-hidden="true" />
      {!revealed && (
        <>
          <p className="sr-only" aria-live="polite">
            Compte à rebours avant {year}
          </p>
          <div className="ny-count" key={count} aria-hidden="true">
            <span className="ny-ring" />
            <span className="ny-digit">{count}</span>
          </div>
          <button ref={skip} type="button" className="ny-skip" onClick={() => setCount(0)}>
            Passer
          </button>
        </>
      )}
      {revealed && (
        <>
          <div className="ny-sky" aria-hidden="true">
            {bursts.map((burst) => (
              <Firework key={burst.id} burst={burst} />
            ))}
            {!reduced &&
              confetti.map((piece) => (
                <span key={piece.id} className="ny-confetti" style={piece.style} />
              ))}
            {!reduced && <span className="ny-flash" />}
          </div>
          <div className="ny-content">
            <p className="ny-kicker">Bonne année</p>
            <h2 id="ny-title" className="ny-year">
              <span className="sr-only">Bonne année </span>
              {year}
            </h2>
            <p className="ny-lead">
              Tout le mois de janvier, Batonator se met sur son trente-et-un. Choisis ton ambiance :
            </p>
            <fieldset className="ny-looks">
              <legend className="sr-only">Ton ambiance pour janvier</legend>
              {LOOKS.map((look) => (
                <label key={look.mode} className={`ny-look ny-look-${look.mode}`}>
                  <input
                    type="radio"
                    name="ny-look"
                    value={look.mode}
                    checked={mode === look.mode}
                    onChange={() => setColorMode(look.mode)}
                  />
                  <span className="ny-look-preview" aria-hidden="true">
                    <span className="ny-look-name">Noé</span>
                    <span className="ny-look-bars">
                      <span />
                      <span />
                      <span />
                      <span />
                    </span>
                  </span>
                  <span className="ny-look-title">{look.name}</span>
                  <span className="ny-look-line">{look.line}</span>
                </label>
              ))}
            </fieldset>
            <div className="ny-actions">
              <button ref={enter} type="button" className="ny-enter" onClick={() => onClose(true)}>
                Entrer dans {year}
              </button>
              <button type="button" className="ny-keep" onClick={() => onClose(false)}>
                Garder mon thème habituel
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
