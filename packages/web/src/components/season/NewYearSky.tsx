import { useMemo, type CSSProperties } from 'react';
import { useColorModeAttribute } from '../../colorMode';
import { Firework, useFireworks, useReducedMotion } from './fireworks';
import { seeded } from './seeded';

/**
 * Behind the tiles all January: by night (« Minuit doré ») a starry sky and fireworks, a salvo on
 * arrival then one now and then; by day (« Champagne ») bubbles rising, a rush of them on arrival.
 * Still when less motion is asked.
 */
export function NewYearSky() {
  const mode = useColorModeAttribute();
  const reduced = useReducedMotion();
  return mode === 'dark' ? (
    <Night reduced={reduced} />
  ) : (
    <div className="sky" aria-hidden="true">
      <Bubbles reduced={reduced} />
    </div>
  );
}

function Night({ reduced }: { reduced: boolean }) {
  const stars = useMemo(() => {
    const r = seeded(2027);
    return Array.from({ length: 90 }, (_, i) => ({
      id: i,
      style: {
        left: `${r() * 100}%`,
        top: `${r() * 100}%`,
        '--star-size': `${1 + r() * 1.8}px`,
        animationDelay: `${-r() * 4}s`,
      } as CSSProperties,
    }));
  }, []);
  // The arrival's salvo goes off in front of the page, for a few seconds; later ones stay behind.
  const salvo = useFireworks({
    salvo: [300, 700, 1100, 1500, 2000, 2600],
    area: { top: 10, bottom: 55 },
    big: true,
    enabled: !reduced,
  });
  const later = useFireworks({ salvo: [], every: 6500, enabled: !reduced });
  return (
    <>
      <div className="sky" aria-hidden="true">
        {stars.map((star) => (
          <span key={star.id} className="sky-star" style={star.style} />
        ))}
        {later.map((burst) => (
          <Firework key={burst.id} burst={burst} />
        ))}
      </div>
      <div className="sky-front" aria-hidden="true">
        {salvo.map((burst) => (
          <Firework key={burst.id} burst={burst} />
        ))}
      </div>
    </>
  );
}

function Bubbles({ reduced }: { reduced: boolean }) {
  const bubbles = useMemo(() => {
    const r = seeded(1231);
    const make = (count: number, rush: boolean) =>
      Array.from({ length: count }, (_, i) => ({
        id: `${rush ? 'r' : 'b'}${i}`,
        rush,
        style: {
          left: `${r() * 100}%`,
          '--bubble-size': `${(rush ? 4 : 8) + r() * (rush ? 10 : 22)}px`,
          animationDuration: `${rush ? 1.6 + r() * 1.6 : 14 + r() * 12}s`,
          animationDelay: `${rush ? r() * 0.9 : -r() * 24}s`,
        } as CSSProperties,
      }));
    // A rush on arrival, then a slow, steady fizz.
    return [...make(46, true), ...make(26, false)];
  }, []);
  if (reduced) return null;
  return (
    <>
      {bubbles.map((bubble) => (
        <span
          key={bubble.id}
          className={bubble.rush ? 'sky-bubble sky-bubble-rush' : 'sky-bubble'}
          style={bubble.style}
        />
      ))}
    </>
  );
}
