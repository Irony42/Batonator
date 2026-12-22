import { useLayoutEffect, useRef, useState } from 'react';
import { useColorModeAttribute } from '../../colorMode';
import { previewedSeason, seasonOf, today } from '../../season';
import { SEASON_TITLES, sayingOf } from '../../themes/saison/words';
import { firstOfTheDay, useOpening, type Hold } from '../useOpening';
import { useReducedMotion } from './fireworks';
import { seasonBefore, type Look } from './saison/looks';
import { startScene } from './saison/scene';

const SEEN_KEY = 'batonator.saison.ouverture';
/** How long today's valley has the screen before the page comes in: the day's first visit... */
const FIRST: Hold = { ready: 1700, atMost: 4500 };
/** ... and the next ones. */
const AGAIN: Hold = { ready: 700, atMost: 1800 };

/**
 * Behind the page in the Saison theme: a painted valley in today's season, by day or by night, with
 * its weather. Each opening turns last season's valley into today's, under the season's name; a
 * click, a key or the wheel brings the page in at once. A still picture when less motion is asked.
 */
export function SeasonScene() {
  const season = seasonOf(today());
  const night = useColorModeAttribute() === 'dark';
  const still = useReducedMotion();
  const host = useRef<HTMLDivElement>(null);
  const shown = useRef<Look | null>(null);
  const [hold] = useState(() =>
    previewedSeason() || firstOfTheDay(SEEN_KEY, today()) ? FIRST : AGAIN,
  );
  // themes/saison/theme.css hides the page during the opening, then raises the tiles.
  const { stage, ready, gone } = useOpening(hold, still);

  useLayoutEffect(() => {
    const look: Look = { season, night };
    return startScene(host.current!, {
      look,
      from: shown.current ?? { season: seasonBefore(season), night },
      still,
      onReady: () => {
        shown.current = look;
        ready();
      },
    });
  }, [season, night, still, ready]);

  return (
    <>
      <div ref={host} className="scene" aria-hidden="true" />
      <Materials />
      {stage !== 'none' && (
        <div
          className={`season-title is-${stage}`}
          aria-hidden="true"
          onAnimationEnd={(event) => {
            if (stage === 'leaving' && event.target === event.currentTarget) gone();
          }}
        >
          <p className="season-name">
            {[...SEASON_TITLES[season]].map((letter, i) => (
              <span key={i} style={{ '--i': i } as React.CSSProperties}>
                {letter === ' ' ? '\u00a0' : letter}
              </span>
            ))}
          </p>
          <p className="season-saying">{sayingOf(today())}</p>
        </div>
      )}
    </>
  );
}

/** A side shoot and its leaf, high on one twig, lower on the next. */
const TWIGS = [
  {
    id: 'saison-feuille-1',
    twig: 'M0 7Q1 3.500 3 2',
    leaf: 'M3 2Q1.500 -3 6 -5.500Q8.500 -1 3 2z',
    vein: 'M3 2Q4 -1.500 5.600 -4',
    colour: '--mat-1',
  },
  {
    id: 'saison-feuille-2',
    twig: 'M0 12Q1 8.500 3 7',
    leaf: 'M3 7Q1.500 2 6 -.5Q8.500 4 3 7z',
    vein: 'M3 7Q4 3.500 5.600 1',
    colour: '--mat-2',
  },
] as const;

/**
 * What tops the leader's bâtons, as SVG markers the theme's CSS hangs on the tally: blossoms on
 * green stems, ice lollies, leaves on twigs, the grips and baskets of ski poles.
 */
function Materials() {
  return (
    <svg className="materials" width="0" height="0" aria-hidden="true">
      <defs>
        <marker id="saison-fleur" viewBox="-6 -6 12 12" markerWidth="5" markerHeight="5">
          {[0, 72, 144, 216, 288].map((a) => (
            <ellipse
              key={a}
              cy="-3"
              rx="2"
              ry="2.8"
              transform={`rotate(${a})`}
              fill="var(--mat-1)"
            />
          ))}
          <circle r="1.5" fill="var(--mat-2)" />
        </marker>
        {(['--mat-1', '--mat-2', '--mat-3', '--mat-4'] as const).map((colour, i) => (
          <marker
            key={colour}
            id={`saison-glace-${i + 1}`}
            viewBox="-2.6 -1 5.2 16"
            refX="0"
            refY="1"
            markerWidth="2.5"
            markerHeight="7.7"
            overflow="visible"
          >
            <path
              d="M-2.4 14v-11.600a2.400 2.400 0 0 1 4.800 0v11.600q0 1 -1 1h-2.800q-1 0 -1 -1z"
              fill={`var(${colour})`}
            />
            <path
              d="M-1.100 3v8"
              stroke="#ffffff"
              strokeOpacity=".65"
              strokeWidth=".7"
              strokeLinecap="round"
            />
          </marker>
        ))}
        {TWIGS.map(({ id, twig, leaf, vein, colour }) => (
          <marker
            key={id}
            id={id}
            viewBox="-6 -8 12 18"
            refX="0"
            refY="0"
            markerWidth="6"
            markerHeight="9"
            overflow="visible"
          >
            <path
              d={twig}
              fill="none"
              stroke="var(--stick)"
              strokeWidth="1"
              strokeLinecap="round"
            />
            <path d={leaf} fill={`var(${colour})`} />
            <path
              d={vein}
              fill="none"
              stroke="var(--mat-3)"
              strokeWidth=".5"
              strokeLinecap="round"
            />
          </marker>
        ))}
        <marker
          id="saison-poignee"
          viewBox="-2 -2 4 8"
          refX="0"
          refY="0"
          markerWidth="2.4"
          markerHeight="4.8"
          overflow="visible"
        >
          <rect x="-1.300" y="-1.500" width="2.600" height="6" rx="1.200" fill="var(--mat-1)" />
          <path d="M1 0q2.400 2 .4 4.500" fill="none" stroke="var(--mat-1)" strokeWidth=".5" />
        </marker>
        <marker
          id="saison-rondelle"
          viewBox="-4 -5 8 6"
          refX="0"
          refY="0"
          markerWidth="4"
          markerHeight="3"
          overflow="visible"
        >
          <ellipse cy="-3.200" rx="3" ry="1" fill="none" stroke="var(--mat-1)" strokeWidth=".9" />
        </marker>
      </defs>
    </svg>
  );
}
