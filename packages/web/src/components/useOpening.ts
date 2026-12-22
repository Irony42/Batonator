import { useCallback, useLayoutEffect, useRef, useState } from 'react';

export interface Hold {
  /** How long the opening has the screen once it is ready (ms). */
  ready: number;
  /** Never longer than this, ready or not. */
  atMost: number;
}

/** Whether this is the first opening of the day in this browser. */
export function firstOfTheDay(key: string, date: Date): boolean {
  const day = date.toDateString();
  try {
    if (localStorage.getItem(key) === day) return false;
    localStorage.setItem(key, day);
    return true;
  } catch {
    return false; // Storage blocked: every opening is the short one.
  }
}

/**
 * The opening of a theme: `data-opening` on <html> while the page steps aside (the theme's CSS hides
 * it), until `ready` was called and the time is up. A click, a key or the wheel brings the page in
 * at once. No opening when `still`.
 *
 * `stage` is for what the opening shows over the page: 'on', then 'leaving' until `gone` is called.
 */
export function useOpening(hold: Hold, still: boolean) {
  const [stage, setStage] = useState<'on' | 'leaving' | 'none'>('on');
  // For good: motion coming back later must not bring the opening over the page.
  if (still && stage !== 'none') setStage('none');
  /** The page is in: nothing brings the opening back. */
  const entered = useRef(false);
  const waiting = useRef<ReturnType<typeof setTimeout>>(undefined);
  const deadline = useRef<ReturnType<typeof setTimeout>>(undefined);

  const enter = useCallback(() => {
    if (entered.current) return;
    entered.current = true;
    clearTimeout(waiting.current);
    clearTimeout(deadline.current);
    delete document.documentElement.dataset.opening;
    setStage('leaving');
  }, []);

  const ready = useCallback(() => {
    if (entered.current) return;
    clearTimeout(waiting.current);
    waiting.current = setTimeout(enter, hold.ready);
  }, [enter, hold]);

  // Before the paint: the page must not flash before it steps aside.
  useLayoutEffect(() => {
    if (still) entered.current = true;
    if (entered.current) return;
    document.documentElement.dataset.opening = '';
    deadline.current = setTimeout(enter, hold.atMost);
    // A tap must not press what the page brings under the finger: it enters once the tap is over.
    const tapped = () => setTimeout(enter, 60);
    window.addEventListener('pointerup', tapped);
    window.addEventListener('pointercancel', tapped);
    window.addEventListener('keydown', enter);
    window.addEventListener('wheel', enter, { passive: true });
    return () => {
      clearTimeout(waiting.current);
      clearTimeout(deadline.current);
      window.removeEventListener('pointerup', tapped);
      window.removeEventListener('pointercancel', tapped);
      window.removeEventListener('keydown', enter);
      window.removeEventListener('wheel', enter);
      delete document.documentElement.dataset.opening;
    };
  }, [still, hold, enter]);

  const gone = useCallback(() => setStage('none'), []);
  return { stage, ready, gone };
}
