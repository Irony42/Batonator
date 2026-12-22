import { useEffect, useState, useSyncExternalStore, type CSSProperties } from 'react';

// Fireworks for the New Year: a rocket climbs, bursts into a ring of sparks that fall and fade.
// Pure decoration (aria-hidden), drawn with CSS animations (themes/nouvelan/theme.css).

const COLOURS = ['#ffd978', '#fff1c4', '#ffb35c', '#ffe9a6', '#ffc7dd', '#c9d8ff'];
const SPARKS = 30;
/** A burst lives this long (ms): the rocket, then the sparks falling. */
const LIFE = 2600;

export interface Burst {
  id: number;
  /** Position on the screen, in % of its width and height. */
  x: number;
  y: number;
  colour: string;
  /** How far the sparks fly, in px. */
  size: number;
}

let nextId = 1;

/** Same draw every time: a small seeded generator, so the sky does not jump between renders. */
export function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function randomBurst(
  area: { top: number; bottom: number } = { top: 8, bottom: 45 },
  big = false,
): Burst {
  return {
    id: nextId++,
    x: 8 + Math.random() * 84,
    y: area.top + Math.random() * (area.bottom - area.top),
    colour: COLOURS[Math.floor(Math.random() * COLOURS.length)]!,
    size: big ? 140 + Math.random() * 120 : 90 + Math.random() * 90,
  };
}

const REDUCED = '(prefers-reduced-motion: reduce)';

/** Whether the reader asked for less motion: then nothing explodes, nothing rises. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia?.(REDUCED);
      query?.addEventListener('change', onChange);
      return () => query?.removeEventListener('change', onChange);
    },
    () => window.matchMedia?.(REDUCED).matches ?? false,
  );
}

/**
 * Bursts on a schedule: `salvo` delays (ms) right away, then one burst every `every` ms (with some
 * jitter) while the page is visible. Each burst is dropped once it has faded.
 */
export function useFireworks(options: {
  salvo: number[];
  every?: number;
  area?: { top: number; bottom: number };
  /** Bigger bursts, for the moments meant to be seen. */
  big?: boolean;
  enabled?: boolean;
}): Burst[] {
  const { salvo, every, area, big = false, enabled = true } = options;
  const [bursts, setBursts] = useState<Burst[]>([]);
  const key = salvo.join(',');

  useEffect(() => {
    if (!enabled) return;
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const later = (fn: () => void, ms: number) => {
      const timer = setTimeout(() => {
        timers.delete(timer);
        fn();
      }, ms);
      timers.add(timer);
    };
    const fire = () => {
      if (document.visibilityState === 'hidden') return;
      const burst = randomBurst(area, big);
      setBursts((current) => [...current, burst]);
      later(() => setBursts((current) => current.filter((b) => b.id !== burst.id)), LIFE);
    };
    for (const delay of key ? key.split(',').map(Number) : []) later(fire, delay);
    if (every) {
      const loop = () => {
        fire();
        later(loop, every * (0.7 + Math.random() * 0.6));
      };
      later(loop, (key ? Math.max(...key.split(',').map(Number)) : 0) + every);
    }
    return () => timers.forEach(clearTimeout);
    // area is a constant per caller.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, every, enabled]);

  return bursts;
}

const sparkAngles = Array.from({ length: SPARKS }, (_, i) => (360 / SPARKS) * i);

/** One firework: its rocket trail, the flash, then the ring of sparks. */
export function Firework({ burst }: { burst: Burst }) {
  const style = {
    left: `${burst.x}%`,
    top: `${burst.y}%`,
    '--fw-colour': burst.colour,
    '--fw-size': `${burst.size}px`,
  } as CSSProperties;
  return (
    <span className="fw" style={style}>
      <span className="fw-rocket" />
      <span className="fw-flash" />
      {sparkAngles.map((angle, i) => (
        <span
          key={angle}
          className="fw-arm"
          style={{ '--fw-angle': `${angle + (i % 2 ? 4 : 0)}deg` } as CSSProperties}
        >
          <span className={i % 3 === 0 ? 'fw-spark fw-spark-short' : 'fw-spark'} />
        </span>
      ))}
    </span>
  );
}
