/** A felt decoration in a 100 × 100 box, hung by the middle of its top edge. */
export interface Decoration {
  felt: string;
  fill: string;
  /** Path, colour, and a stroke width for the lines. */
  sewn: readonly (readonly [d: string, colour: string, line?: number])[];
}

const CREAM = '#fff8ef';
const RED = '#b3202a';
const GREEN = '#1e6b3c';
const GOLD = '#e8b33a';
const DARK = '#2a1a14';

const BALL = 'M50 14a42 42 0 1 1-.1 0Z';
const CAP: Decoration['sewn'][number] = ['M42 6h16v11H42Z', GOLD];

export const DECORATIONS: readonly Decoration[] = [
  // A bauble, its zigzag knitted by somebody in a hurry.
  {
    felt: BALL,
    fill: RED,
    sewn: [
      ['M12 48L24 60 37 48 50 60 63 48 76 60 88 48', CREAM, 6],
      ['M20 78q30 12 60 0', GOLD, 5],
      CAP,
    ],
  },
  // The gingerbread man: not laughing.
  {
    felt: 'M50 6a20 20 0 0 1 13 35c10 3 20-1 25 5s1 15-9 15c-6 1-10 0-13 1 1 10 12 18 10 27s-14 9-19 2c-3-4-5-9-7-9s-4 5-7 9c-5 7-17 7-19-2s9-17 10-27c-3-1-7 0-13-1-10 0-14-9-9-15s15-2 25-5A20 20 0 0 1 50 6Z',
    fill: '#a8642c',
    sewn: [
      ['M42 22v5M58 22v5', DARK, 4],
      ['M42 37q8-6 16 0', DARK, 3],
      ['M50 50v.1M50 60v.1M50 70v.1', RED, 7],
      ['M17 48l5 8M83 48l-5 8M30 82l8 6M70 82l-8 6', CREAM, 3.5],
    ],
  },
  // A sock, for the ones who gave socks last year.
  {
    felt: 'M32 10h36v42q0 14 16 18c14 5 12 24-4 24H46C30 94 26 84 32 70Z',
    fill: GREEN,
    sewn: [
      ['M27 7h46v18H27Z', CREAM],
      ['M66 94q0-17 17-22c14 5 11 22-3 22Z', RED],
      ['M35 38h30M35 48h30', GOLD, 4],
    ],
  },
  // The jumper itself, one size only.
  {
    felt: 'M34 12h6q10 9 20 0h6l29 27-14 15-9-7v43H28V47l-9 7L5 39Z',
    fill: RED,
    sewn: [
      ['M28 50h44v15H28Z', CREAM],
      ['M30 62l5-9 5 9 5-9 5 9 5-9 5 9 5-9 5 9', GREEN, 3],
      ['M28 85h44', CREAM, 4],
      ['M46 32a4 4 0 1 0 8 0 4 4 0 1 0-8 0', GOLD],
    ],
  },
  // A star.
  {
    felt: 'M50 6L62 37 95 39 69 60 78 92 50 74 22 92 31 60 5 39 38 37Z',
    fill: GOLD,
    sewn: [
      ['M42 48v5M58 48v5', DARK, 4],
      ['M42 60q8 7 16 0', DARK, 3.5],
    ],
  },
  // A mitten: the other one is lost.
  {
    felt: 'M34 74V38C34 18 44 8 56 8s22 10 22 30v36ZM36 62C22 62 10 48 16 39s18 2 22 10Z',
    fill: '#1c2a4a',
    sewn: [
      ['M29 72h54v20H29Z', CREAM],
      ['M56 24v26M45 30l22 14M67 30L45 44', CREAM, 4],
    ],
  },
  // A second bauble, with spots.
  {
    felt: BALL,
    fill: GREEN,
    sewn: [
      ['M30 42v.1M52 34v.1M72 46v.1M40 60v.1M62 64v.1M32 78v.1M54 84v.1M76 74v.1', CREAM, 9],
      CAP,
    ],
  },
];
