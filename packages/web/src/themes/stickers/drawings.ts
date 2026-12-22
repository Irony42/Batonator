/** One die-cut sticker, in a 100 × 100 box: its outline, then what is printed on it. */
export interface Drawing {
  outline: string;
  fill: string;
  /** Path, fill, and a stroke width for the lines. */
  prints: readonly (readonly [d: string, colour: string, line?: number])[];
  says?: { text: string; x: number; y: number; size: number; colour: string };
}

const INK = '#2a1e1a';

export const DRAWINGS: readonly Drawing[] = [
  // A star that saw the joke coming.
  {
    outline: 'M50 6L63 36 96 39 71 61 79 93 50 76 21 93 29 61 4 39 37 36Z',
    fill: '#ffe27a',
    prints: [
      ['M40 48v7M60 48v7', INK, 5],
      ['M41 67q9-7 18 0', INK, 4],
      ['M29 60a5 4 0 1 0 .1 0M71 60a5 4 0 1 0 .1 0', '#ff8fb1'],
    ],
  },
  // A smile, tears included.
  {
    outline: 'M50 6a44 44 0 1 1-.1 0Z',
    fill: '#ffe27a',
    prints: [
      ['M24 42q8-10 16 0M60 42q8-10 16 0', INK, 5],
      ['M26 54h48q-3 26-24 26T26 54Z', INK],
      ['M36 72q14-9 28 0-5 8-14 8t-14-8Z', '#ff5a3c'],
      ['M18 48q-11 12-6 18 7 3 9-4ZM82 48q11 12 6 18-7 3-9-4Z', '#7cc8ff'],
    ],
  },
  // The banana skin.
  {
    outline:
      'M46 8q9-4 11 5l1 16q22 12 34 46 2 8-6 7-14-4-22-16 0 14-9 25-6 5-10-1-8-10-8-23-8 14-24 18-8 1-6-7 11-38 34-49Z',
    fill: '#ffe27a',
    prints: [
      ['M47 34q-6 14-7 32M56 34q7 12 8 30', '#c98f00', 4],
      ['M46 8q9-4 11 5v5H45Z', '#7a4b1d'],
      ['M44 46v5M58 46v5', INK, 5],
      ['M46 59q5 5 10 0', INK, 3.5],
    ],
  },
  // « LOL ».
  {
    outline: 'M16 14h68q12 0 12 12v32q0 12-12 12H46L26 92l2-22H16Q4 70 4 58V26q0-12 12-12Z',
    fill: '#ff8fb1',
    prints: [],
    says: { text: 'LOL', x: 50, y: 44, size: 34, colour: INK },
  },
  // A rainbow, for the ones without a punchline.
  {
    outline: 'M4 72a46 46 0 0 1 92 0q-2 14-16 14t-17-13a13 13 0 0 0-26 0q-3 13-17 13T4 72Z',
    fill: '#ffffff',
    prints: [
      ['M14 70a36 36 0 0 1 72 0', '#ff5a3c', 9],
      ['M22.500 70a27.500 27.500 0 0 1 55 0', '#ffe27a', 9],
      ['M31 70a19 19 0 0 1 38 0', '#7cc8ff', 9],
      [
        'M8 76q2-9 10-7 6-7 12 0 8 0 7 8-1 6-8 6H16q-8-1-8-7ZM63 76q2-9 10-7 6-7 12 0 8 0 7 8-1 6-8 6H71q-8-1-8-7Z',
        '#f1ecff',
      ],
    ],
  },
  // A cactus: dry humour.
  {
    outline:
      'M38 20a12 12 0 0 1 24 0v22h8V32a8 8 0 0 1 16 0v14q0 12-12 12H62v8h12l-6 28H32l-6-28h12V54H26q-12 0-12-12V32a8 8 0 0 1 16 0v8h8Z',
    fill: '#a8e6b8',
    prints: [
      ['M26 66h48l-6 28H32Z', '#ff5a3c'],
      ['M50 18v10M44 34v7M56 46v7', '#2f7d4b', 3.5],
      ['M44 52v4M55 52v4', INK, 4.5],
      ['M47 62h6', INK, 3],
    ],
  },
  // The lightning of a good idea.
  {
    outline: 'M58 4L20 54h22L34 96 80 42H56l12-38Z',
    fill: '#7cc8ff',
    prints: [
      ['M44 40v6M57 40v6', INK, 5],
      ['M45 55q6 5 11-1', INK, 3.5],
    ],
  },
  // Five bâtons.
  {
    outline: 'M18 8h64q12 0 12 12v60q0 12-12 12H18Q6 92 6 80V20Q6 8 18 8Z',
    fill: '#fffdf6',
    prints: [
      ['M26 24l-2 52M42 24l-2 52M58 24l-2 52M74 24l-2 52', INK, 7],
      ['M14 66L86 36', '#ff5a3c', 8],
    ],
  },
  // A heart, a little broken.
  {
    outline: 'M50 92Q4 60 6 32 10 8 32 10q12 2 18 13Q56 12 68 10q22-2 26 22 2 28-44 60Z',
    fill: '#ff5a3c',
    prints: [
      ['M50 23l-8 15 13 10-10 14 6 12', '#fffdf6', 4.5],
      ['M20 30q2-9 10-10', '#ffb3a6', 5],
    ],
  },
  // A ghost: who gave me that bâton?
  {
    outline: 'M50 6q34 0 34 38v48L70 82 60 94 50 83 40 94 30 82 16 92V44Q16 6 50 6Z',
    fill: '#c8a8ff',
    prints: [
      ['M38 36a5 7 0 1 0 .1 0M62 36a5 7 0 1 0 .1 0', INK],
      ['M50 58a6 8 0 1 0 .1 0', INK],
      ['M28 56a5 4 0 1 0 .1 0M72 56a5 4 0 1 0 .1 0', '#ff8fb1'],
    ],
  },
  // « 0/20 ».
  {
    outline:
      'M50 4l11 10 14-6 5 15 15 3-2 15 9 12-11 10 1 15-15 2-7 13-14-6-12 9-10-11-15 2-2-15-14-6 5-14L0 40l12-9 0-15 15-1 8-13Z',
    fill: '#ff5a3c',
    prints: [],
    says: { text: '0/20', x: 50, y: 48, size: 27, colour: INK },
  },
  // The coffee machine's regular.
  {
    outline: 'M14 28h56q4 0 4 5h6q16 2 14 20T72 72q-3 16-14 16H28Q16 88 14 70Z',
    fill: '#7cc8ff',
    prints: [
      ['M74 43q11 0 10 9t-11 10Z', '#fffdf6'],
      ['M16 34h54', '#7a4b1d', 8],
      ['M32 52v5M54 52v5', INK, 5],
      ['M36 67q7 6 14 0', INK, 3.5],
    ],
  },
];
