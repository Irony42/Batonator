import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useColorModeAttribute } from '../../colorMode';
import { today } from '../../season';
import { openingLine } from '../../themes/shortways/words';
import { useReducedMotion } from '../season/fireworks';
import { firstOfTheDay, useOpening, type Hold } from '../useOpening';
import { startCover, startNetwork } from './scene';

const SEEN_KEY = 'batonator.shortways.ouverture';
/** How long the cover stays: the day's first visit, then the next ones. */
const FIRST: Hold = { ready: 1700, atMost: 3500 };
const AGAIN: Hold = { ready: 650, atMost: 1500 };

/**
 * The Shortways theme's scene: a network like the logo's behind the page, its lights taking the
 * shortest way from the logo to the tiles. It opens on the charter's cover. A still picture when
 * less motion is asked.
 */
export function NetworkScene() {
  const night = useColorModeAttribute() === 'dark';
  const still = useReducedMotion();
  const behind = useRef<HTMLCanvasElement>(null);
  const cover = useRef<HTMLCanvasElement>(null);
  const logo = useRef<HTMLImageElement>(null);
  const network = useRef<ReturnType<typeof startNetwork>>(null);
  const opener = useRef<ReturnType<typeof startCover>>(null);
  const [hold] = useState(() => (firstOfTheDay(SEEN_KEY, today()) ? FIRST : AGAIN));
  // themes/shortways/theme.css hides the page during the opening, then raises the tiles.
  const { stage, ready, gone } = useOpening(hold, still);

  useLayoutEffect(() => {
    const running = startNetwork(behind.current!, { night, still });
    network.current = running;
    return running.stop;
  }, [night, still]);

  useLayoutEffect(() => {
    // No cover either when motion comes back after the opening.
    if (still || !cover.current || !logo.current) return;
    const running = startCover(cover.current, logo.current, gone);
    opener.current = running;
    return running.stop;
  }, [still, gone]);

  useEffect(() => {
    if (stage !== 'leaving') return;
    opener.current?.open();
    network.current?.tour();
  }, [stage]);

  return (
    <>
      <canvas ref={behind} className="ways" aria-hidden="true" />
      <svg className="ways-marks" width="0" height="0" aria-hidden="true">
        <defs>
          {/* Both ends of the fifth stroke: a link between two knots. A marker does not see the
              colours of the line that wears it, hence one per background. */}
          {['page', 'navy', 'bleu'].map((ground) => (
            <marker
              key={ground}
              id={`shortways-noeud-${ground}`}
              className={`on-${ground}`}
              viewBox="-4 -4 8 8"
              markerWidth="3"
              markerHeight="3"
            >
              <circle r="2.5" fill="var(--knot)" stroke="var(--way)" strokeWidth="2" />
            </marker>
          ))}
        </defs>
      </svg>
      {stage !== 'none' && (
        <div className={`ways-cover is-${stage}`} aria-hidden="true">
          <canvas ref={cover} />
          <img
            ref={logo}
            src="/brands/shortways/logo-couverture.png"
            alt=""
            width="1400"
            height="494"
            onLoad={ready}
            onError={ready}
          />
          <p>{openingLine(today())}</p>
        </div>
      )}
    </>
  );
}
