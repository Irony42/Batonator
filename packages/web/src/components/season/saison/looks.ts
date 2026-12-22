import type { SeasonName } from '../../../season';

// The colours of the painted landscape: the same valley eight times, four seasons by day and by
// night. The page's own colours are in themes/saison/theme.css.

export interface Look {
  season: SeasonName;
  night: boolean;
}

/** Shades of one thing, from the shadow to the light. */
export interface Shades {
  dark: string[];
  mid: string[];
  light: string[];
}

export interface Paint {
  /** The sky from the top to the horizon: [where, colour]. */
  sky: [number, string][];
  /** The sun or the moon: place (parts of the width and of the sky's height), size, colours. */
  light: { x: number; y: number; r: number; colour: string; halo: string };
  /** What the distance fades into. */
  haze: string;
  mountains: [string, string];
  /** Snow on the peaks, if any. */
  peaks: string | null;
  /** The far hill, the middle one, then the near ground: top and bottom of each. */
  hills: [string, string][];
  /** Brush strokes on the hills. */
  grass: string[];
  forest: Shades;
  lake: [string, string];
  /** Sparkles on the lake. */
  glitter: string;
  bark: { dark: string; mid: string; light: string };
  /** The great tree's leaves or blossoms; bare in winter. */
  leaves: Shades | null;
  /** Snow lying on branches, roofs and conifers. */
  snow: { light: string; shade: string } | null;
  house: { wall: string; shade: string; roof: string; roofShade: string; window: string };
  cloud: { light: string; shade: string } | null;
}

type Key = `${SeasonName}-${'day' | 'night'}`;

const PAINTS: Record<Key, Paint> = {
  'printemps-day': {
    sky: [
      [0, '#8fd0f2'],
      [0.45, '#c9e9f7'],
      [0.8, '#fdeaf0'],
      [1, '#ffe3d3'],
    ],
    light: { x: 0.3, y: 0.3, r: 34, colour: '#fffdf0', halo: '#fff3c4' },
    haze: '#fdeef2',
    mountains: ['#b9c9ea', '#93b3d4'],
    peaks: '#ffffff',
    hills: [
      ['#a9d6a0', '#8cc587'],
      ['#9bd46f', '#6fb851'],
      ['#7cc653', '#4b9a3c'],
    ],
    grass: ['#c6ea8c', '#8fd05f', '#5fae48', '#e6f5a5'],
    forest: {
      dark: ['#4c8a5a', '#3f7c52'],
      mid: ['#69a868', '#7cba70'],
      light: ['#a5d98a', '#f6bfd2'],
    },
    lake: ['#bfe6f3', '#7cc4dd'],
    glitter: '#ffffff',
    bark: { dark: '#3f2a2c', mid: '#6b4a47', light: '#a07a70' },
    leaves: {
      dark: ['#d9709c', '#c95c8c', '#e285aa'],
      mid: ['#f5a3c1', '#f9b4cd', '#ef90b4'],
      light: ['#ffd9e6', '#fff0f5', '#ffffff', '#ffc7da'],
    },
    snow: null,
    house: {
      wall: '#fff6e6',
      shade: '#e6cfc0',
      roof: '#c9604b',
      roofShade: '#a44a3a',
      window: '#6d93ad',
    },
    cloud: { light: '#ffffff', shade: '#e3e4f4' },
  },
  'printemps-night': {
    sky: [
      [0, '#0f0c2b'],
      [0.45, '#2a1c52'],
      [0.8, '#5d3570'],
      [1, '#a35a7e'],
    ],
    light: { x: 0.3, y: 0.26, r: 38, colour: '#fff3e6', halo: '#ffc9dd' },
    haze: '#7a4876',
    mountains: ['#4a376f', '#382a5c'],
    peaks: '#a892cc',
    hills: [
      ['#2f3560', '#262c52'],
      ['#24385a', '#1b2b48'],
      ['#1b3148', '#101d30'],
    ],
    grass: ['#35597a', '#2a476a', '#47708a', '#1f3a58'],
    forest: {
      dark: ['#1b2244', '#171d3b'],
      mid: ['#262f58', '#2f3866'],
      light: ['#6d5a92', '#3f4a7d'],
    },
    lake: ['#7a4d80', '#2b2558'],
    glitter: '#ffd6e4',
    bark: { dark: '#170f22', mid: '#33233c', light: '#6d4c66' },
    leaves: {
      dark: ['#6b2f63', '#5a2759', '#7c3a6e'],
      mid: ['#b05a8d', '#c46d9c', '#9a4a80'],
      light: ['#f0a6c6', '#ffc9dd', '#ffe3ee', '#e58fb6'],
    },
    snow: null,
    house: {
      wall: '#5a4a72',
      shade: '#3f3459',
      roof: '#3a2444',
      roofShade: '#2a1a35',
      window: '#ffcf7a',
    },
    cloud: null,
  },
  'ete-day': {
    sky: [
      [0, '#1f97e3'],
      [0.5, '#6cc7f4'],
      [0.85, '#c8edf9'],
      [1, '#fff0c9'],
    ],
    light: { x: 0.24, y: 0.24, r: 46, colour: '#fffbe0', halo: '#ffe27a' },
    haze: '#dff3f6',
    mountains: ['#8fb9dc', '#6a9cc4'],
    peaks: null,
    hills: [
      ['#8cc48c', '#6fb07a'],
      ['#f0cf6a', '#d9ab42'],
      ['#6fb544', '#3b8433'],
    ],
    grass: ['#ffe596', '#a6d65c', '#4f9a3a', '#e8c452'],
    forest: {
      dark: ['#1f5f45', '#2a6d4a'],
      mid: ['#3f8a55', '#4f9b58'],
      light: ['#8cc968', '#a8dc74'],
    },
    lake: ['#7fdcea', '#149bb8'],
    glitter: '#ffffff',
    bark: { dark: '#3b2618', mid: '#6b4a2c', light: '#a87f4f' },
    leaves: {
      dark: ['#1d5c34', '#246a3a', '#1a5230'],
      mid: ['#3a8f43', '#4a9f45', '#2f8040'],
      light: ['#8ccf55', '#b3e067', '#6fbd4c', '#d8ee86'],
    },
    snow: null,
    house: {
      wall: '#fffaf0',
      shade: '#e9d6b8',
      roof: '#e07a4a',
      roofShade: '#bb5c33',
      window: '#3f86a8',
    },
    cloud: { light: '#ffffff', shade: '#d3e9f6' },
  },
  'ete-night': {
    sky: [
      [0, '#040b1f'],
      [0.45, '#0b2142'],
      [0.8, '#15475f'],
      [1, '#3f8073'],
    ],
    light: { x: 0.24, y: 0.22, r: 26, colour: '#fdf8dc', halo: '#cfe8c8' },
    haze: '#1f5661',
    mountains: ['#173a56', '#112c46'],
    peaks: null,
    hills: [
      ['#123a45', '#0f303c'],
      ['#113437', '#0c2529'],
      ['#0d2a26', '#061512'],
    ],
    grass: ['#1f5548', '#184539', '#2c6b52', '#123a30'],
    forest: {
      dark: ['#08201f', '#0a2626'],
      mid: ['#0f322f', '#123a35'],
      light: ['#1f5548', '#184a42'],
    },
    lake: ['#2f6f6c', '#0b2a42'],
    glitter: '#e8f5d0',
    bark: { dark: '#0b0f12', mid: '#1e2420', light: '#4a5540' },
    leaves: {
      dark: ['#071c17', '#0a241c', '#061813'],
      mid: ['#12392a', '#174432', '#0f3024'],
      light: ['#2f6b45', '#3f8052', '#255a3c', '#5c9a5c'],
    },
    snow: null,
    house: {
      wall: '#2f4a52',
      shade: '#21373f',
      roof: '#1b262e',
      roofShade: '#121b22',
      window: '#ffd978',
    },
    cloud: null,
  },
  'automne-day': {
    sky: [
      [0, '#e9b872'],
      [0.4, '#f7d9a0'],
      [0.8, '#fdeccb'],
      [1, '#ffdca8'],
    ],
    light: { x: 0.28, y: 0.46, r: 44, colour: '#fff8dd', halo: '#ffd98a' },
    haze: '#fbe3bb',
    mountains: ['#d9b48f', '#c0906f'],
    peaks: null,
    hills: [
      ['#d9a25c', '#c48746'],
      ['#c97a35', '#a65a27'],
      ['#a8622a', '#6f3a18'],
    ],
    grass: ['#e8b25a', '#c97a35', '#8f4a20', '#f0cb7a'],
    forest: {
      dark: ['#7a3a1c', '#8a4a20'],
      mid: ['#b8622a', '#cf8232'],
      light: ['#edb045', '#e08a3a'],
    },
    lake: ['#f6dcae', '#b98a5e'],
    glitter: '#fff6dc',
    bark: { dark: '#2b1a12', mid: '#573624', light: '#96684a' },
    leaves: {
      dark: ['#8a2a14', '#9c3a16', '#7a2412'],
      mid: ['#cc4a1c', '#dd6a20', '#c23a1c', '#e07d22'],
      light: ['#f6a42c', '#ffc24a', '#f08a2a', '#ffd873'],
    },
    snow: null,
    house: {
      wall: '#f5e2c4',
      shade: '#d6b48c',
      roof: '#8a4630',
      roofShade: '#6b3323',
      window: '#ffdf94',
    },
    cloud: { light: '#fff3d8', shade: '#edc793' },
  },
  'automne-night': {
    sky: [
      [0, '#0d0914'],
      [0.4, '#26121f'],
      [0.75, '#5a2422'],
      [1, '#b3532a'],
    ],
    light: { x: 0.22, y: 0.42, r: 84, colour: '#ffbf6b', halo: '#ff8f3a' },
    haze: '#5f2a20',
    mountains: ['#3a1c24', '#2c151d'],
    peaks: null,
    hills: [
      ['#331a1c', '#281418'],
      ['#2b1614', '#1e0f0f'],
      ['#1f100d', '#0d0606'],
    ],
    grass: ['#4f2a1c', '#3a1e16', '#6b3a20', '#2b1611'],
    forest: {
      dark: ['#170b0e', '#1d0f11'],
      mid: ['#2f1717', '#3a1d18'],
      light: ['#6b3018', '#7f3d1c'],
    },
    lake: ['#a8512c', '#2a1219'],
    glitter: '#ffc987',
    bark: { dark: '#0b0608', mid: '#24120f', light: '#6b3a20' },
    leaves: {
      dark: ['#33100c', '#3f150d', '#290c0a'],
      mid: ['#7a2a12', '#8f3814', '#682010'],
      light: ['#d9742a', '#f0953a', '#b5531e', '#ffb35c'],
    },
    snow: null,
    house: {
      wall: '#4a2c2a',
      shade: '#341d1e',
      roof: '#1f1113',
      roofShade: '#150a0c',
      window: '#ffbd5a',
    },
    cloud: null,
  },
  'hiver-day': {
    sky: [
      [0, '#9cc4e6'],
      [0.45, '#cfe3f2'],
      [0.8, '#f4efee'],
      [1, '#fddfcd'],
    ],
    light: { x: 0.26, y: 0.56, r: 32, colour: '#fffaf0', halo: '#ffe6c9' },
    haze: '#eef3f8',
    mountains: ['#b6cbe2', '#93afd0'],
    peaks: '#ffffff',
    hills: [
      ['#e3edf6', '#c6d8ea'],
      ['#eff5fb', '#cbdcee'],
      ['#fbfdff', '#cfdff0'],
    ],
    grass: ['#ffffff', '#d3e2f1', '#bcd1e6', '#f4f9fe'],
    forest: {
      dark: ['#33566b', '#3d6377'],
      mid: ['#557f92', '#6b94a5'],
      light: ['#e9f3fa', '#ffffff'],
    },
    lake: ['#dcecf6', '#a5c8e0'],
    glitter: '#ffffff',
    bark: { dark: '#2f2a33', mid: '#574e58', light: '#8d818a' },
    leaves: null,
    snow: { light: '#ffffff', shade: '#bfd4e8' },
    house: {
      wall: '#e9d5c3',
      shade: '#c9b0a3',
      roof: '#7d4a48',
      roofShade: '#613837',
      window: '#ffd58a',
    },
    cloud: { light: '#ffffff', shade: '#d6e2ee' },
  },
  'hiver-night': {
    sky: [
      [0, '#030817'],
      [0.45, '#08203b'],
      [0.8, '#10405a'],
      [1, '#2b7280'],
    ],
    light: { x: 0.26, y: 0.2, r: 24, colour: '#f3faff', halo: '#bfe3ff' },
    haze: '#1d5468',
    mountains: ['#1f3f60', '#17314e'],
    peaks: '#8fb8d6',
    hills: [
      ['#2b5578', '#1f4263'],
      ['#3a678c', '#234a6d'],
      ['#4a7a9f', '#1b3c5c'],
    ],
    grass: ['#6b9cbf', '#3f6f94', '#8ab8d4', '#2f5a7d'],
    forest: {
      dark: ['#08182b', '#0b1f35'],
      mid: ['#122b45', '#183552'],
      light: ['#4a7a9f', '#7fb0cf'],
    },
    lake: ['#2b7a86', '#123a5a'],
    glitter: '#c6ffe9',
    bark: { dark: '#0a0f1b', mid: '#1f2a3b', light: '#4a5a70' },
    leaves: null,
    snow: { light: '#b5d8ec', shade: '#4f82a8' },
    house: {
      wall: '#3a4a63',
      shade: '#2a374d',
      roof: '#1b2538',
      roofShade: '#131b2b',
      window: '#ffcf70',
    },
    cloud: null,
  },
};

export function paintOf(look: Look): Paint {
  return PAINTS[`${look.season}-${look.night ? 'night' : 'day'}`];
}

const BEFORE: Record<SeasonName, SeasonName> = {
  printemps: 'hiver',
  ete: 'printemps',
  automne: 'ete',
  hiver: 'automne',
};

/** The season that just ended: the landscape turns from it to today's when the page opens. */
export function seasonBefore(season: SeasonName): SeasonName {
  return BEFORE[season];
}
