import { seeded } from '../../components/season/seeded';
import {
  cover,
  easeInOut,
  easeOut,
  fitText,
  margins,
  overshoot,
  play,
  step,
  type Look,
  type Scenery,
  type Stage,
} from '../../components/scenery/stage';

// Néo-brutal: big flat shapes that bump into each other in the margins, black outline, hard shadow.
// It opens on five slabs of colour, the name stamped on them.

const FLAT = ['#ffe14d', '#ff5caa', '#36f1b5', '#ff7a1a', '#2d5bff'];

/** Outlines in a box from -50 to 50. */
type Outline = (path: Path2D) => void;

const spikes = (count: number, inner: number): Outline => {
  return (path) => {
    for (let i = 0; i < count * 2; i += 1) {
      const r = i % 2 ? inner : 50;
      const turn = (i / count) * Math.PI;
      path.lineTo(Math.sin(turn) * r, -Math.cos(turn) * r);
    }
    path.closePath();
  };
};

const polygon =
  (points: string): Outline =>
  (path) => {
    for (const point of points.split(' ')) {
      const [x, y] = point.split(',').map(Number) as [number, number];
      path.lineTo(x, y);
    }
    path.closePath();
  };

const OUTLINES: readonly { outline: Outline; says?: string }[] = [
  { outline: spikes(12, 38), says: 'HA' },
  { outline: (path) => path.arc(0, 0, 46, 0, Math.PI * 2), says: ':(' },
  { outline: polygon('-46,-16 6,-16 6,-42 50,0 6,42 6,16 -46,16') },
  {
    outline: polygon(
      '-16,-48 16,-48 16,-16 48,-16 48,16 16,16 16,48 -16,48 -16,16 -48,16 -48,-16 -16,-16',
    ),
  },
  { outline: polygon('-48,-30 48,-30 48,30 6,30 -14,50 -14,30 -48,30'), says: 'NUL' },
  { outline: polygon('0,-48 50,42 -50,42'), says: '!' },
  { outline: spikes(5, 21) },
  { outline: polygon('10,-50 -34,8 -4,8 -14,50 36,-12 4,-12 22,-50') },
  {
    outline: (path) => {
      path.moveTo(-48, 24);
      path.arc(0, 24, 48, Math.PI, 0);
      path.closePath();
    },
  },
  { outline: polygon('-42,-42 42,-42 42,42 -42,42'), says: '卌' },
];

interface Shape {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  turn: number;
  spin: number;
  kind: number;
  colour: number;
  /** Seconds since the last bump: it is squashed for an instant. */
  bump: number;
  left: number;
  right: number;
}

let outlines: Path2D[] | null = null;
function paths(): Path2D[] {
  outlines ??= OUTLINES.map(({ outline }) => {
    const path = new Path2D();
    outline(path);
    return path;
  });
  return outlines;
}

function drawShape(ctx: CanvasRenderingContext2D, shape: Shape, night: boolean) {
  const { x, y, r, turn, kind, colour, bump } = shape;
  const path = paths()[kind]!;
  const size = r / 50;
  const squash = bump < 0.22 ? 1 - Math.sin((bump / 0.22) * Math.PI) * 0.14 : 1;
  const line = night ? '#ffffff' : '#000000';
  const place = (dx: number, dy: number) => {
    ctx.translate(x + dx, y + dy);
    ctx.scale(2 - squash, squash);
    ctx.rotate(turn);
    ctx.scale(size, size);
  };
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3 / size;
  ctx.strokeStyle = line;
  ctx.save();
  place(6, 6);
  ctx.fillStyle = line;
  ctx.fill(path);
  ctx.stroke(path);
  ctx.restore();
  ctx.save();
  place(0, 0);
  const flat = FLAT[colour]!;
  ctx.fillStyle = flat;
  ctx.fill(path);
  ctx.stroke(path);
  const says = OUTLINES[kind]!.says;
  const ink = flat === '#2d5bff' ? '#ffffff' : '#000000';
  if (says === '卌') {
    // Five bâtons, drawn: no font has them in Archivo Black.
    ctx.strokeStyle = ink;
    ctx.lineWidth = 8;
    ctx.beginPath();
    for (const at of [-21, -7, 7, 21]) {
      ctx.moveTo(at, -24);
      ctx.lineTo(at, 24);
    }
    ctx.moveTo(-32, 14);
    ctx.lineTo(32, -14);
    ctx.stroke();
  } else if (says) {
    ctx.fillStyle = ink;
    ctx.font = '400 34px "Archivo Black"';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(says, 0, says === '!' ? 14 : 2);
  }
  ctx.restore();
}

function page(canvas: HTMLCanvasElement, { night, still }: Look) {
  let shapes: Shape[] = [];

  const hit = (shape: Shape) => {
    if (shape.bump < 0.3) return;
    shape.bump = 0;
    shape.colour = (shape.colour + 1) % FLAT.length;
    shape.spin = -shape.spin;
  };

  return play(canvas, {
    still,
    layout(w, h) {
      const r = seeded(21);
      let kind = 0;
      shapes = margins(w).flatMap(({ left, right }) => {
        const wide = right - left;
        const most = Math.min(54, wide * 0.32);
        const count = Math.max(2, Math.min(9, Math.round((wide * h) / 34000)));
        return Array.from({ length: count }, (_, i): Shape => {
          const size = most * (0.68 + r() * 0.32);
          return {
            x: left + size + 8 + r() * (wide - size * 2 - 16),
            y: ((i + 0.5) / count) * h,
            vx: (r() - 0.5) * 60,
            vy: (r() < 0.5 ? -1 : 1) * (16 + r() * 22),
            r: size,
            turn: (r() - 0.5) * 0.7,
            spin: (r() - 0.5) * 0.5,
            kind: kind++ % OUTLINES.length,
            colour: Math.floor(r() * FLAT.length),
            bump: 9,
            left,
            right,
          };
        });
      });
    },
    moves({ dt, h, pointer }) {
      for (const shape of shapes) {
        shape.bump += dt;
        shape.x += shape.vx * dt;
        shape.y += shape.vy * dt;
        shape.turn += shape.spin * dt;
        // Slows back down to a stroll after a shove.
        const speed = Math.hypot(shape.vx, shape.vy);
        if (speed > 46) {
          shape.vx -= shape.vx * dt * 1.1;
          shape.vy -= shape.vy * dt * 1.1;
        }
        const low = shape.left + shape.r + 4;
        const high = shape.right - shape.r - 10;
        if (shape.x < low || shape.x > high) {
          shape.vx = Math.abs(shape.vx) * (shape.x < low ? 1 : -1);
          shape.x = Math.max(low, Math.min(high, shape.x));
          hit(shape);
        }
        if (shape.y < shape.r + 24 || shape.y > h - shape.r - 10) {
          shape.vy = Math.abs(shape.vy) * (shape.y < shape.r + 24 ? 1 : -1);
          shape.y = Math.max(shape.r + 24, Math.min(h - shape.r - 10, shape.y));
          hit(shape);
        }
        const dx = shape.x - pointer.x;
        const dy = shape.y - pointer.y;
        const far = Math.hypot(dx, dy) || 1;
        if (pointer.inside && far < shape.r + 12) {
          shape.vx = (dx / far) * 330;
          shape.vy = (dy / far) * 330;
          hit(shape);
        }
      }
      for (const [i, a] of shapes.entries()) {
        for (const b of shapes.slice(i + 1)) {
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const far = Math.hypot(dx, dy) || 1;
          const over = (a.r + b.r) * 0.92 - far;
          if (over <= 0) continue;
          const nx = dx / far;
          const ny = dy / far;
          a.x -= (nx * over) / 2;
          a.y -= (ny * over) / 2;
          b.x += (nx * over) / 2;
          b.y += (ny * over) / 2;
          const push = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
          if (push <= 0) continue;
          a.vx -= push * nx;
          a.vy -= push * ny;
          b.vx += push * nx;
          b.vy += push * ny;
          hit(a);
          hit(b);
        }
      }
      return shapes.length > 0;
    },
    paint({ ctx }) {
      for (const shape of shapes) drawShape(ctx, shape, night);
    },
  });
}

const LINES = [
  'MÊME LE DIMANCHE',
  'ENCORE UNE SEMAINE DE BLAGUES',
  '0 % DRÔLE',
  'GARANTI SANS HUMOUR',
  'À LIRE AVEC UN CASQUE',
  'DERNIER AVERTISSEMENT',
  'FERMÉ. BLAGUES OUVERTES.',
] as const;

const black = (px: number) => `400 ${px}px "Archivo Black"`;
const WORDS = ['BATO', 'NATOR'];

function opening(canvas: HTMLCanvasElement, line: string) {
  function slabs({ ctx, w, h, t }: Stage) {
    const tall = h / FLAT.length;
    FLAT.forEach((flat, i) => {
      const p = easeOut(step(t, i * 0.05, 0.28));
      const x = (1 - p) * w * (i % 2 ? 1 : -1);
      ctx.fillStyle = '#000000';
      ctx.fillRect(x - 6, i * tall - 3, w + 12, tall + 6);
      ctx.fillStyle = flat;
      ctx.fillRect(x, i * tall + 3, w, tall - 6);
    });
  }

  function stamp(stage: Stage) {
    const { ctx, w, h, t } = stage;
    const size = Math.min(h * 0.33, fitText(ctx, 'NATOR', black, w * 0.86, 330));
    ctx.save();
    // Each word makes the whole poster jump.
    const shock = [0.45, 0.68, 0.9].reduce(
      (sum, at) => sum + Math.max(0, 1 - Math.abs(t - at - 0.05) / 0.09),
      0,
    );
    ctx.translate(Math.sin(t * 90) * shock * 9, Math.cos(t * 70) * shock * 9);
    ctx.translate(w / 2, h * 0.47);
    ctx.rotate(-0.05);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    WORDS.forEach((word, i) => {
      const p = step(t, 0.32 + i * 0.23, 0.14);
      if (p === 0) return;
      ctx.save();
      ctx.globalAlpha = Math.min(1, p * 2);
      ctx.translate(0, (i - 0.5) * size * 0.88);
      const big = 1 + (1 - p) ** 2 * 2.4;
      ctx.scale(big, big);
      ctx.font = black(size);
      const deep = size * 0.055;
      ctx.lineWidth = size * 0.07;
      ctx.strokeStyle = '#000000';
      ctx.fillStyle = '#000000';
      ctx.strokeText(word, deep, deep);
      ctx.fillText(word, deep, deep);
      ctx.strokeText(word, 0, 0);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(word, 0, 0);
      ctx.restore();
    });

    // The fifth bâton crosses the whole name.
    const slash = easeInOut(step(t, 0.8, 0.16));
    if (slash > 0) {
      const long = Math.min(w * 0.92, size * 4.1);
      ctx.save();
      ctx.rotate(-0.2);
      ctx.fillStyle = '#000000';
      ctx.fillRect(-long / 2 - 4, -size * 0.085, long * slash + 14, size * 0.22);
      ctx.fillStyle = '#ff5caa';
      ctx.fillRect(-long / 2, -size * 0.07, long * slash, size * 0.14);
      ctx.restore();
    }

    const label = step(t, 1.12, 0.2);
    if (label > 0) {
      const px = fitText(ctx, line, black, w * 0.74, 34);
      ctx.save();
      ctx.translate(0, size * 1.06);
      ctx.rotate(0.085);
      ctx.scale(overshoot(label), overshoot(label));
      ctx.font = black(px);
      const wide = ctx.measureText(line).width + px * 1.4;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-wide / 2 + 7, -px + 7, wide, px * 2);
      ctx.fillStyle = '#000000';
      ctx.fillRect(-wide / 2, -px, wide, px * 2);
      ctx.fillStyle = '#ffe14d';
      ctx.fillText(line, 0, px * 0.08);
      ctx.restore();
    }
    ctx.restore();
  }

  return cover(canvas, 0.62, (stage, leaving) => {
    const { ctx, w, h } = stage;
    if (leaving === 0) {
      slabs(stage);
      stamp(stage);
      return;
    }
    // The slabs leave with their piece of the name, one to the left, one to the right.
    const tall = h / FLAT.length;
    FLAT.forEach((_, i) => {
      const p = step(leaving, i * 0.09, 0.62) ** 2;
      if (p === 1) return;
      ctx.save();
      ctx.translate(p * w * 1.04 * (i % 2 ? 1 : -1), 0);
      ctx.beginPath();
      ctx.rect(-8, i * tall, w + 16, tall);
      ctx.clip();
      slabs(stage);
      stamp(stage);
      ctx.fillStyle = '#000000';
      ctx.fillRect(-8, i * tall, 8, tall);
      ctx.fillRect(w, i * tall, 8, tall);
      ctx.restore();
    });
  });
}

export const scenery: Scenery = {
  fonts: ['400 100px "Archivo Black"'],
  hold: 1950,
  page,
  cover: (canvas) => opening(canvas, LINES[new Date().getDay()]!),
};
