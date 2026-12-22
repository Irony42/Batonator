import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useColorModeAttribute } from '../../colorMode';
import { today } from '../../season';
import { useReducedMotion } from '../season/fireworks';
import { firstOfTheDay, useOpening, type Hold } from '../useOpening';
import type { Cover, Scenery } from './stage';

const fontsOf = ({ fonts = [] }: Scenery) =>
  Promise.all(fonts.map((font) => document.fonts?.load(font)));

/**
 * A theme's scene behind the page, and its opening: a cover painted over the page, the first time
 * of the day only. A still picture, without the cover, when less motion is asked.
 */
export function ThemeScenery({ id, scenery }: { id: string; scenery: Scenery }) {
  const night = useColorModeAttribute() === 'dark';
  const reduced = useReducedMotion();
  const behind = useRef<HTMLCanvasElement>(null);
  const over = useRef<HTMLCanvasElement>(null);
  const painted = useRef<Cover>(null);
  const [first] = useState(() => firstOfTheDay(`batonator.${id}.ouverture`, today()));
  const [hold] = useState<Hold>(() => ({ ready: scenery.hold, atMost: scenery.hold + 1500 }));
  // styles/scenery.css hides the page during the opening.
  const { stage, ready, gone } = useOpening(hold, reduced || !first);
  const covered = stage !== 'none';

  useLayoutEffect(() => {
    const paint = () => scenery.page(behind.current!, { night, still: reduced });
    let stop = paint();
    let left = false;
    // A still picture is painted once: again when its fonts are there.
    if (reduced && scenery.fonts)
      fontsOf(scenery).then(
        () => {
          if (left) return;
          stop();
          stop = paint();
        },
        () => {},
      );
    return () => {
      left = true;
      stop();
    };
  }, [scenery, night, reduced]);

  useLayoutEffect(() => {
    if (!covered || !over.current) return;
    const canvas = over.current;
    let left = false;
    const start = () => {
      if (left) return;
      painted.current = scenery.cover(canvas, { night, still: false });
      ready();
    };
    fontsOf(scenery).then(start, start);
    return () => {
      left = true;
      painted.current?.stop();
      painted.current = null;
    };
    // The cover keeps the look it began with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [covered, scenery, ready]);

  useEffect(() => {
    if (stage !== 'leaving') return;
    if (painted.current) painted.current.leave(gone);
    else gone();
  }, [stage, gone]);

  return (
    <>
      <canvas ref={behind} className="scenery" aria-hidden="true" />
      {covered && <canvas ref={over} className={`scenery-cover is-${stage}`} aria-hidden="true" />}
    </>
  );
}
