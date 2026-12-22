// The jumper as a grid of stitches: the name, a reindeer and Fair Isle rows, knitted on one wool.

/** Wools: red or pine for the ground (`.`), then cream, green, gold, brown, dark, and the nose. */
type Wool = '.' | 'c' | 'g' | 'y' | 'b' | 'k' | 'n';

export interface Jumper {
  columns: number;
  rows: number;
  /** The width and the height of a stitch (px). */
  cell: number;
  tall: number;
  at: (column: number, row: number) => Wool;
  /** The middle of the reindeer's nose, and of the space left under the name (px). */
  nose: { x: number; y: number };
  under: number;
  /** The bulbs sewn on it (px). */
  bulbs: { x: number; y: number }[];
}

const LETTERS: Record<string, readonly string[]> = {
  B: ['ccc.', 'c..c', 'c..c', 'ccc.', 'c..c', 'c..c', 'ccc.'],
  A: ['.cc.', 'c..c', 'c..c', 'cccc', 'c..c', 'c..c', 'c..c'],
  T: ['ccccc', '..c..', '..c..', '..c..', '..c..', '..c..', '..c..'],
  O: ['.cc.', 'c..c', 'c..c', 'c..c', 'c..c', 'c..c', '.cc.'],
  N: ['c...c', 'cc..c', 'c.c.c', 'c.c.c', 'c..cc', 'c...c', 'c...c'],
  R: ['ccc.', 'c..c', 'c..c', 'ccc.', 'c.c.', 'c..c', 'c..c'],
};

const REINDEER = [
  'c..c.c...c.c..c',
  'cc.c.c...c.c.cc',
  '.cccc.....cccc.',
  '...cc.....cc...',
  '....cc...cc....',
  '.....bbbbb.....',
  '.bbb.bbbbb.bbb.',
  '..bbbbbbbbbbb..',
  '....cccbccc....',
  '....cckbkcc....',
  '....cccbccc....',
  '....bbbbbbb....',
  '...bbbnnnbbb...',
  '...bbbnnnbbb...',
  '....bbnnnbb....',
  '.....bbbbb.....',
] as const;

const TREE = [
  '...y...',
  '...g...',
  '..ggg..',
  '.ggggg.',
  '..ggg..',
  '.ggggg.',
  'ggggggg',
  '...c...',
];
const FLAKE = [
  '...c...',
  '.c.c.c.',
  '..ccc..',
  'ccccccc',
  '..ccc..',
  '.c.c.c.',
  '...c...',
  '.......',
];

const word = (text: string) =>
  Array.from({ length: 7 }, (_, row) => [...text].map((letter) => LETTERS[letter]![row]).join('.'));

const TALL = 0.8;

export function jumper(w: number, h: number): Jumper {
  const lines = w >= 640 || w > h ? [word('BATONATOR')] : [word('BATO'), word('NATOR')];
  const wide = Math.max(...lines.map((line) => line[0]!.length));
  // Enough rows for the reindeer over the name, however low the window.
  const needed = 38 + lines.length * 8;
  // An odd number of stitches: what is centred falls on one.
  const columns = Math.max(wide + 6, Math.ceil(w / 23), Math.ceil((w * TALL * needed) / h)) | 1;
  const cell = w / columns;
  const tall = cell * TALL;
  const rows = Math.ceil(h / tall);
  const middle = (columns - 1) / 2;
  const grid = new Map<string, Wool>();
  const knit = (motif: readonly string[], left: number, top: number) =>
    motif.forEach((line, row) =>
      [...line].forEach((wool, i) => {
        if (wool !== '.') grid.set(`${left + i} ${top + row}`, wool as Wool);
      }),
    );
  const centred = (motif: readonly string[], at: number, top: number) =>
    knit(motif, middle + at - (motif[0]!.length - 1) / 2, top);
  /** A row of stitches, one out of two. */
  const dots = (row: number, wool: Wool) => {
    for (let i = middle % 2; i < columns; i += 2) grid.set(`${i} ${row}`, wool);
  };
  /** Trees and snowflakes in turn, on both sides of the middle, `free` stitches left there. */
  const frieze = (top: number, free: number) => {
    for (let i = 0, at = free; at < middle + 8; i += 1, at += 11) {
      const motif = i % 2 ? FLAKE : TREE;
      centred(motif, at, top);
      if (at > 0) centred(motif, -at, top);
    }
  };

  const name = lines.length * 8 - 1;
  const top = Math.round(rows / 2 - name / 2) + 1;
  lines.forEach((line, i) =>
    knit(line, middle - Math.floor((line[0]!.length - 1) / 2), top + i * 8),
  );
  const reindeer = top - 4 - REINDEER.length;
  dots(top - 3, 'y');
  centred(REINDEER, 0, reindeer);
  frieze(reindeer + 5, 14);
  dots(reindeer - 2, 'c');
  frieze(reindeer - 12, 0);
  const foot = top + name + (lines.length > 1 ? 9 : 7);
  dots(foot, 'y');
  frieze(foot + 2, 0);
  dots(foot + 11, 'c');
  // Flecks on what is left.
  for (const from of [reindeer - 15, foot + 14]) {
    const away = from < top ? -1 : 1;
    for (let row = from, i = 0; row >= 0 && row < rows; row += away * 3, i += 1) {
      for (let column = (middle + (i % 2) * 3) % 6; column < columns; column += 6) {
        grid.set(`${column} ${row}`, 'c');
      }
    }
  }

  const px = (column: number, row: number) => ({ x: (column + 0.5) * cell, y: (row + 0.5) * tall });
  const bulbs = [];
  for (const row of [top - 3, foot]) {
    for (let at = 4; at < middle; at += 6) {
      bulbs.push(px(middle - at, row), px(middle + at, row));
    }
  }
  return {
    columns,
    rows,
    cell,
    tall,
    at: (column, row) => grid.get(`${column} ${row}`) ?? '.',
    nose: px(middle, reindeer + 13),
    under: (top + name + 3.2) * tall,
    bulbs,
  };
}

const WOOLS: Record<Wool, [light: string, dark: string]> = {
  '.': ['#c42a35', '#a31a24'],
  c: ['#fffaf2', '#e9dcc8'],
  g: ['#2f8f55', '#1e6b3c'],
  y: ['#f6c650', '#d99c22'],
  b: ['#b57742', '#925a2c'],
  k: ['#3a2418', '#24140c'],
  n: ['#ff5648', '#e8251b'],
};
const PINE: [string, string] = ['#1f5a3a', '#174730'];

/** Knits the whole jumper: each stitch is a V, its left leg in the light. */
export function drawJumper(ctx: CanvasRenderingContext2D, of: Jumper, night: boolean) {
  const { columns, rows, cell, tall, at } = of;
  ctx.fillStyle = night ? '#103322' : '#7f131b';
  ctx.fillRect(0, 0, columns * cell, rows * tall + tall);
  // One stitch of each wool, stamped: thousands of ellipses would take several frames.
  const scale = ctx.getTransform().a;
  const stitches = new Map<string, HTMLCanvasElement>();
  const stitch = (wool: Wool) => {
    let one = stitches.get(wool);
    if (one) return one;
    one = document.createElement('canvas');
    one.width = Math.ceil(cell * 1.4 * scale);
    one.height = Math.ceil(tall * 2 * scale);
    const pen = one.getContext('2d')!;
    pen.scale(one.width / (cell * 1.4), one.height / (tall * 2));
    const [light, dark] = wool === '.' && night ? PINE : WOOLS[wool];
    for (const [colour, x, lean] of [
      [light, 0.49, -0.5],
      [dark, 0.91, 0.5],
    ] as const) {
      pen.fillStyle = colour;
      pen.beginPath();
      pen.ellipse(cell * x, tall, cell * 0.21, tall * 0.68, lean, 0, Math.PI * 2);
      pen.fill();
    }
    stitches.set(wool, one);
    return one;
  };
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const x = (column - 0.2) * cell;
      const y = (row - 0.5) * tall;
      ctx.drawImage(stitch(at(column, row)), x, y, cell * 1.4, tall * 2);
    }
  }
}
