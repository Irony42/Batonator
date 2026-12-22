import { seeded } from '../../components/season/seeded';
import {
  cover,
  easeInOut,
  easeOut,
  fitText,
  margins,
  play,
  step,
  type Point,
  type Scenery,
  type Stage,
} from '../../components/scenery/stage';
import { DOODLES } from './doodles';

// The Tableau theme: the board of the meeting room. Felt pens by day, chalk by night.

const PENS = {
  day: {
    ink: ['#2357c6', '#d23b3b', '#1d7f63', '#1f2a44'],
    alpha: 0.6,
    width: 3,
    trail: '#2357c6',
  },
  night: {
    ink: ['#f2f4f7', '#ffd866', '#ff9d8f', '#9cc4ff'],
    alpha: 0.62,
    width: 3.4,
    trail: '#f2f4f7',
  },
};

const PEN_SPEED = 190;
const CELL = 178;

interface Stroke {
  path: Path2D;
  length: number;
}

let drawn: Stroke[][] | null = null;
function doodles(): Stroke[][] {
  drawn ??= DOODLES.map((strokes) =>
    strokes.map((d) => {
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      line.setAttribute('d', d);
      return { path: new Path2D(d), length: line.getTotalLength() };
    }),
  );
  return drawn;
}

/** A place on the board where doodles come one after the other. */
interface Spot extends Point {
  size: number;
  tilt: number;
  doodle: number;
  ink: number;
  /** Seconds since the pen came down; negative: not yet. */
  age: number;
  stays: number;
}

const WIPE = 0.7;

function drawDoodle(ctx: CanvasRenderingContext2D, spot: Spot, night: boolean) {
  const pens = PENS[night ? 'night' : 'day'];
  const strokes = doodles()[spot.doodle]!;
  let left = spot.age * PEN_SPEED;
  const wiped = step(spot.age, spot.stays, WIPE);
  ctx.save();
  ctx.translate(spot.x, spot.y);
  ctx.rotate(spot.tilt);
  ctx.scale(spot.size / 100, spot.size / 100);
  ctx.translate(-50, -50);
  ctx.strokeStyle = pens.ink[spot.ink]!;
  ctx.lineWidth = pens.width;
  // A wiped board keeps a ghost of what was there.
  ctx.globalAlpha = pens.alpha * (1 - wiped * 0.9);
  for (const { path, length } of strokes) {
    if (left <= 0) break;
    ctx.setLineDash([Math.min(length, left), length + 10]);
    ctx.stroke(path);
    left -= length;
  }
  ctx.setLineDash([]);
  if (wiped > 0 && wiped < 1) {
    // The duster, back and forth over the doodle.
    ctx.globalAlpha = 1;
    drawDuster(ctx, 50 + Math.sin(wiped * Math.PI * 4) * 38, 10 + wiped * 84, 34, 0.3);
  }
  ctx.restore();
}

/** The felt duster and its wooden back. */
function drawDuster(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  turn: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(turn);
  ctx.fillStyle = 'rgb(0 0 0 / 0.18)';
  roundRect(
    ctx,
    -size / 2 + size * 0.05,
    -size * 0.2 + size * 0.09,
    size,
    size * 0.46,
    size * 0.08,
  );
  ctx.fillStyle = '#4a5160';
  roundRect(ctx, -size / 2, size * 0.02, size, size * 0.22, size * 0.05);
  ctx.fillStyle = '#c98f52';
  roundRect(ctx, -size / 2, -size * 0.22, size, size * 0.28, size * 0.08);
  ctx.fillStyle = 'rgb(255 255 255 / 0.28)';
  roundRect(ctx, -size * 0.42, -size * 0.17, size * 0.84, size * 0.05, size * 0.025);
  ctx.restore();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

/** The marks a duster always leaves: wide, faint, never the same way twice. */
function smears(ctx: CanvasRenderingContext2D, w: number, h: number, night: boolean) {
  const r = seeded(41);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = night ? 'rgb(242 244 247 / 0.016)' : 'rgb(35 87 198 / 0.022)';
  for (let i = 0; i < 16; i += 1) {
    ctx.lineWidth = 34 + r() * 60;
    const y = r() * h;
    const x = r() * w;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 160, y - 60 + r() * 120, x + 260 + r() * 300, y - 80 + r() * 160);
    ctx.stroke();
  }
  ctx.restore();
}

function page(canvas: HTMLCanvasElement, { night, still }: { night: boolean; still: boolean }) {
  let spots: Spot[] = [];
  let next = 0;
  /** What the pen under the pointer has just written. */
  let trail: (Point & { age: number })[] = [];
  let seen: Point = { x: -999, y: -999 };
  let beat = 0;

  return play(canvas, {
    still,
    layout(w, h) {
      const r = seeded(7);
      spots = margins(w).flatMap(({ left, right }, side) => {
        const across = Math.max(1, Math.floor((right - left) / CELL));
        const down = Math.max(1, Math.floor(h / (CELL * 1.15)));
        return Array.from({ length: across * down }, (_, i) => {
          const wide = (right - left) / across;
          return {
            x: left + wide * ((i % across) + 0.5) + (r() - 0.5) * 16,
            y: (h / down) * (Math.floor(i / across) + 0.5) + (r() - 0.5) * 50,
            size: Math.min(112, wide * 0.68),
            tilt: (r() - 0.5) * 0.36,
            doodle: 0,
            ink: Math.floor(r() * 4),
            // The board fills up little by little.
            age: still ? 8 : -0.6 - r() * 5 - side * 0.8,
            stays: 13 + r() * 16,
          };
        });
      });
      next = 0;
      for (const spot of spots) spot.doodle = next++ % DOODLES.length;
    },
    // A hand is not that fast: thirty pictures a second will do.
    pace: () => 0.03,
    moves({ dt, pointer }) {
      if (pointer.inside && Math.hypot(pointer.x - seen.x, pointer.y - seen.y) > 3) {
        seen = { x: pointer.x, y: pointer.y };
        // Without margins, the page hides nearly all of it.
        if (spots.length > 0) trail.push({ ...seen, age: 0 });
      }
      for (const point of trail) point.age += dt;
      trail = trail.filter((point) => point.age < 0.9);
      let moving = trail.length > 0;
      for (const spot of spots) {
        const before = spot.age;
        spot.age += dt;
        const length = doodles()[spot.doodle]!.reduce((sum, s) => sum + s.length, 0);
        if (spot.age > 0 && (before * PEN_SPEED < length || spot.age > spot.stays)) moving = true;
        if (spot.age > spot.stays + WIPE + 1.5) {
          Object.assign(spot, { age: 0, doodle: next++ % DOODLES.length, ink: (spot.ink + 1) % 4 });
        }
      }
      // A last frame once everything stops, for the end of the last stroke.
      beat = moving ? 2 : beat - 1;
      return beat > 0;
    },
    paint({ ctx, w, h }) {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      smears(ctx, w, h, night);
      for (const spot of spots) if (spot.age > 0) drawDoodle(ctx, spot, night);
      ctx.strokeStyle = PENS[night ? 'night' : 'day'].trail;
      trail.forEach((point, i) => {
        const before = trail[i - 1];
        if (!before || Math.hypot(point.x - before.x, point.y - before.y) > 160) return;
        ctx.globalAlpha = 0.5 * (1 - point.age / 0.9);
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(before.x, before.y);
        ctx.lineTo(point.x, point.y);
        ctx.stroke();
      });
      ctx.globalAlpha = 1;
    },
  });
}

const LINES = [
  'Réunion annulée. Blague maintenue.',
  'Ordre du jour : une blague pourrie.',
  'Ne pas effacer. (Si.)',
  'Qui a encore pris le feutre bleu ?',
  'On note tout. Surtout le pire.',
  'Dernière blague avant le week-end.',
  'Même le samedi, le tableau écoute.',
] as const;

/** The pen, its tip at the point where it writes. */
function drawPen(ctx: CanvasRenderingContext2D, x: number, y: number, ink: string, night: boolean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.62);
  ctx.fillStyle = 'rgb(0 0 0 / 0.14)';
  roundRect(ctx, 0, -132, 26, 130, 8);
  if (night) {
    ctx.fillStyle = ink;
    roundRect(ctx, -9, -74, 18, 78, 6);
    ctx.fillStyle = 'rgb(255 255 255 / 0.35)';
    roundRect(ctx, -6, -70, 4, 64, 2);
  } else {
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.moveTo(-3.5, 0);
    ctx.lineTo(3.5, 0);
    ctx.lineTo(8, -20);
    ctx.lineTo(-8, -20);
    ctx.fill();
    ctx.fillStyle = '#f3f5f8';
    roundRect(ctx, -12, -112, 24, 94, 5);
    ctx.fillStyle = ink;
    roundRect(ctx, -12, -142, 24, 36, 6);
    roundRect(ctx, -12, -34, 24, 8, 2);
    ctx.fillStyle = 'rgb(255 255 255 / 0.55)';
    roundRect(ctx, -8, -138, 4, 104, 2);
  }
  ctx.restore();
}

const WRITE = 0.85;
const STROKES = 0.42;

function opening(canvas: HTMLCanvasElement, night: boolean, line: string) {
  const colours = night
    ? {
        board: '#1f242b',
        frame: '#5a4632',
        edge: '#7a6048',
        ink: '#f2f4f7',
        cross: '#ff8a7a',
        soft: '#ffd866',
      }
    : {
        board: '#fdfdfb',
        frame: '#c7ccd2',
        edge: '#eef1f4',
        ink: '#2357c6',
        cross: '#d23b3b',
        soft: '#1f2a44',
      };
  const dust = seeded(3);
  const grains = Array.from({ length: 60 }, () => ({ x: dust(), y: dust(), v: dust() }));

  function write({ ctx, w, h, t }: Stage) {
    ctx.fillStyle = colours.board;
    ctx.fillRect(0, 0, w, h);
    smears(ctx, w, h, night);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const hand = (px: number) => `700 ${px}px Caveat`;
    const size = fitText(ctx, 'Batonator', hand, w * 0.62, 230);
    ctx.font = hand(size);
    const wide = ctx.measureText('Batonator').width;
    const x = (w - wide) / 2;
    const y = h * 0.46;
    const done = easeInOut(step(t, 0.05, WRITE)) * 0.5 + step(t, 0.05, WRITE) * 0.5;
    let pen: Point | null = null;
    let ink = colours.ink;

    // The word appears from under the pen, whose tip goes up and down with the letters.
    ctx.save();
    ctx.beginPath();
    const edge = x - 10 + (wide + 40) * done;
    ctx.moveTo(0, 0);
    ctx.lineTo(edge + size * 0.12, 0);
    ctx.lineTo(edge - size * 0.12, h);
    ctx.lineTo(0, h);
    ctx.clip();
    ctx.fillStyle = colours.ink;
    ctx.fillText('Batonator', x, y);
    ctx.restore();
    if (done < 1) pen = { x: edge, y: y - size * 0.18 + Math.sin(done * 58) * size * 0.16 };

    // Four strokes, the fifth across.
    const top = y + size * 0.28;
    const tall = size * 0.52;
    const gap = size * 0.17;
    const from = w / 2 - gap * 1.5;
    ctx.lineWidth = Math.max(5, size * 0.055);
    for (let i = 0; i < 5; i += 1) {
      const p = easeOut(step(t, 0.05 + WRITE + i * (STROKES / 5), STROKES / 5));
      if (p === 0) break;
      const a =
        i < 4 ? { x: from + gap * i + 5, y: top } : { x: from - gap * 0.7, y: top + tall * 0.76 };
      const b =
        i < 4
          ? { x: from + gap * i - 5, y: top + tall }
          : { x: from + gap * 3.7, y: top + tall * 0.2 };
      const tip = { x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p };
      ctx.strokeStyle = i < 4 ? colours.ink : colours.cross;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(tip.x, tip.y);
      ctx.stroke();
      if (p < 1 || (i === 4 && t < WRITE + STROKES + 0.25)) {
        pen = tip;
        ink = i < 4 ? colours.ink : colours.cross;
      }
    }

    const said = step(t, WRITE + STROKES * 0.7, 0.35);
    ctx.globalAlpha = said;
    ctx.fillStyle = colours.soft;
    ctx.font = hand(Math.min(38, w * 0.066));
    ctx.textAlign = 'center';
    ctx.fillText(line, w / 2, top + tall + Math.min(76, h * 0.1));
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;

    const rim = Math.max(10, Math.min(w, h) * 0.02);
    ctx.lineJoin = 'miter';
    ctx.strokeStyle = colours.frame;
    ctx.lineWidth = rim * 2;
    ctx.strokeRect(0, 0, w, h);
    ctx.strokeStyle = colours.edge;
    ctx.lineWidth = 2;
    ctx.strokeRect(rim, rim, w - rim * 2, h - rim * 2);
    if (pen) drawPen(ctx, pen.x, pen.y, ink, night);
  }

  /** One wipe after the other, down the board. */
  function wipe({ ctx, w, h }: Stage, leaving: number) {
    const rows = 4;
    const tall = h / rows;
    const reach = tall * 0.72;
    const way = easeInOut(leaving) * 0.35 + leaving * 0.65;
    const at = (p: number): Point => {
      const row = Math.min(rows - 1, Math.floor(p * rows));
      const across = p * rows - row;
      const wide = w + reach * 2;
      return {
        x: (row % 2 ? 1 - across : across) * wide - reach,
        y: tall * (row + 0.5) + (across - 0.5) * tall * 0.35,
      };
    };
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = reach * 2;
    ctx.beginPath();
    for (let p = 0; p < way; p += 0.01) {
      const { x, y } = at(p);
      if (p === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    const head = at(Math.min(0.9999, way));
    ctx.lineTo(head.x, head.y);
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';

    // The ink comes off as dust under the duster.
    ctx.fillStyle = night ? 'rgb(242 244 247 / 0.5)' : 'rgb(35 87 198 / 0.4)';
    for (const { x, y, v } of grains) {
      const fall = (leaving * 3 + v) % 1;
      ctx.globalAlpha = 1 - fall;
      ctx.beginPath();
      ctx.arc(
        head.x + (x - 0.5) * reach * 1.8,
        head.y + (y - 0.2) * reach + fall * 90,
        1 + v * 2.2,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    drawDuster(ctx, head.x, head.y, reach * 1.5, Math.floor(way * rows) % 2 ? -1.45 : 1.45);
  }

  return cover(canvas, 1.15, (stage, leaving) => {
    write(stage);
    if (leaving > 0) wipe(stage, leaving);
  });
}

export const scenery: Scenery = {
  fonts: ['700 100px Caveat'],
  hold: 1900,
  page,
  cover: (canvas, { night }) => opening(canvas, night, LINES[new Date().getDay()]!),
};
