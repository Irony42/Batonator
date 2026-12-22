import { seeded } from '../../components/season/seeded';
import {
  clamp,
  cover,
  easeInOut,
  easeOut,
  margins,
  overshoot,
  play,
  step,
  type Look,
  type Point,
  type Scenery,
  type Stage,
} from '../../components/scenery/stage';
import { DECORATIONS } from './decorations';
import { drawJumper, jumper, type Jumper } from './knit';

// Pull moche: felt decorations hang in the margins and swing when the pointer pushes them, over a
// snowman in its own ugly jumper, and it snows everywhere. It opens on the jumper being knitted;
// then somebody pulls the thread.

const RED = '#b3202a';
const GREEN = '#1e6b3c';
const GOLD = '#e8b33a';
const CREAM = '#fff8ef';

const TAU = Math.PI * 2;

let cut: { felt: Path2D; sewn: Path2D[] }[] | null = null;
function felts() {
  cut ??= DECORATIONS.map(({ felt, sewn }) => ({
    felt: new Path2D(felt),
    sewn: sewn.map(([d]) => new Path2D(d)),
  }));
  return cut;
}

/** A decoration hung by its top, at the origin. */
function drawFelt(ctx: CanvasRenderingContext2D, which: number, size: number, night: boolean) {
  const { fill, sewn } = DECORATIONS[which]!;
  const { felt, sewn: paths } = felts()[which]!;
  ctx.save();
  ctx.scale(size / 100, size / 100);
  ctx.translate(-50, -6);
  ctx.lineJoin = ctx.lineCap = 'round';
  // The thickness of the felt.
  ctx.save();
  ctx.translate(3, 5);
  ctx.fillStyle = night ? 'rgb(0 0 0 / 0.4)' : 'rgb(90 50 30 / 0.24)';
  ctx.fill(felt);
  ctx.restore();
  ctx.fillStyle = fill;
  ctx.fill(felt);
  sewn.forEach(([, colour, line], i) => {
    if (line) {
      ctx.lineWidth = line;
      ctx.strokeStyle = colour;
      ctx.stroke(paths[i]!);
    } else {
      ctx.fillStyle = colour;
      ctx.fill(paths[i]!);
    }
  });
  // Blanket stitch all around.
  ctx.save();
  ctx.clip(felt);
  ctx.lineWidth = 9;
  ctx.lineCap = 'butt';
  ctx.setLineDash([3, 6]);
  ctx.strokeStyle = 'rgb(255 248 239 / 0.75)';
  ctx.stroke(felt);
  ctx.restore();
  ctx.restore();
}

interface Hung {
  x: number;
  long: number;
  size: number;
  which: number;
  /** Its angle, and how fast it turns. */
  angle: number;
  speed: number;
  /** When it comes down from the top (s). */
  from: number;
  phase: number;
}

interface Flake {
  x: number;
  y: number;
  /** 0 far, 1 near. */
  near: number;
  drift: number;
  turn: number;
  /** What the pointer gave it. */
  push: number;
}

/** How many flakes at most: a wide screen does not need a blizzard. */
const FLAKES = 110;
const BULBS = ['#ff5a4f', GOLD, '#7cc8ff', '#7fd79a'] as const;

function page(canvas: HTMLCanvasElement, { night, still }: Look) {
  let hung: Hung[] = [];
  let flakes: Flake[] = [];
  let sides: { left: number; right: number }[] = [];
  let seen: Point = { x: -999, y: -999 };
  /** Where the snowman looks, from -1 to 1. */
  const gaze = { x: 0, y: 0 };

  function snowfall({ ctx, w }: Stage) {
    const [left, right] = sides.length > 0 ? [sides[0]!.right, sides[1]!.left] : [0, w];
    ctx.lineCap = 'round';
    ctx.lineWidth = 1.8;
    // Fainter behind the page: words are written straight on it.
    for (const behind of [true, false]) {
      const far = new Path2D();
      const close = new Path2D();
      for (const { x, y, near, turn } of flakes) {
        const within = x > left - 10 && x < right + 10;
        if (within !== behind) continue;
        if (near < 0.72) {
          const r = 1.2 + near * 2.4;
          far.moveTo(x + r, y);
          far.arc(x, y, r, 0, TAU);
          continue;
        }
        const r = 4 + near * 4;
        for (let arm = 0; arm < 3; arm += 1) {
          const way = turn + (arm * Math.PI) / 3;
          const dx = Math.cos(way) * r;
          const dy = Math.sin(way) * r;
          close.moveTo(x - dx, y - dy);
          close.lineTo(x + dx, y + dy);
        }
      }
      const colour = night ? '255 255 255' : '179 32 42';
      const strength = night ? (behind ? 0.3 : 0.6) : behind ? 0.16 : 0.24;
      ctx.fillStyle = ctx.strokeStyle = `rgb(${colour} / ${strength})`;
      ctx.fill(far);
      ctx.stroke(close);
    }
  }

  function hang(ctx: CanvasRenderingContext2D, one: Hung, t: number) {
    const down = still ? 1 : overshoot(step(t, one.from, 0.7));
    if (down <= 0) return;
    ctx.save();
    ctx.translate(one.x, 0);
    ctx.rotate(one.angle);
    const long = one.long * down;
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = night ? 'rgb(255 248 239 / 0.5)' : 'rgb(102 80 63 / 0.6)';
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(0, long);
    ctx.stroke();
    ctx.translate(0, long);
    ctx.rotate(one.angle * 0.6);
    drawFelt(ctx, one.which, one.size, night);
    ctx.restore();
  }

  function drift(
    ctx: CanvasRenderingContext2D,
    corner: number,
    way: 1 | -1,
    wide: number,
    h: number,
  ) {
    for (const [far, tall, colour] of night
      ? ([
          [1.02, 0.42, '#b9cbd6'],
          [0.86, 0.27, '#e6eef3'],
        ] as const)
      : ([
          [1.02, 0.42, '#e2dccf'],
          [0.86, 0.27, '#fffdf9'],
        ] as const)) {
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.moveTo(corner, h + 2);
      ctx.lineTo(corner, h - wide * tall);
      ctx.bezierCurveTo(
        corner + way * wide * far * 0.5,
        h - wide * tall * 1.15,
        corner + way * wide * far * 0.62,
        h - 4,
        corner + way * wide * far,
        h + 2,
      );
      ctx.fill();
    }
  }

  function tree(ctx: CanvasRenderingContext2D, x: number, foot: number, size: number, t: number) {
    ctx.save();
    ctx.translate(x, foot);
    ctx.scale(size / 100, size / 100);
    ctx.fillStyle = '#7a4a22';
    ctx.fillRect(-6, -14, 12, 16);
    ctx.lineJoin = 'round';
    for (const [top, wide, tall] of [
      [-56, 39, 46],
      [-82, 31, 42],
      [-104, 22, 36],
    ] as const) {
      ctx.fillStyle = ctx.strokeStyle = night ? '#226b43' : GREEN;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(0, top);
      ctx.lineTo(wide, top + tall);
      ctx.quadraticCurveTo(0, top + tall + 9, -wide, top + tall);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Snow on the branches.
      ctx.strokeStyle = 'rgb(255 255 255 / 0.85)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-3, top + 3);
      ctx.lineTo(-wide * 0.62, top + tall * 0.66);
      ctx.stroke();
    }
    let i = 0;
    for (const [bx, by] of [
      [-20, -16],
      [2, -20],
      [23, -14],
      [-13, -45],
      [13, -47],
      [1, -72],
      [-6, -84],
    ] as const) {
      const lit = still ? 1 : 0.62 + 0.38 * Math.sin(t * 2.1 + i * 1.9);
      const colour = BULBS[i % BULBS.length]!;
      if (night) {
        ctx.globalAlpha = 0.28 * lit;
        ctx.fillStyle = colour;
        ctx.beginPath();
        ctx.arc(bx, by, 11, 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 0.45 + 0.55 * lit;
      ctx.fillStyle = colour;
      ctx.beginPath();
      ctx.arc(bx, by, 4.2, 0, TAU);
      ctx.fill();
      i += 1;
    }
    ctx.globalAlpha = 1;
    ctx.translate(0, -122);
    drawFelt(ctx, 4, 27, night);
    ctx.restore();
  }

  function snowman(
    ctx: CanvasRenderingContext2D,
    x: number,
    foot: number,
    size: number,
    t: number,
  ) {
    ctx.save();
    ctx.translate(x, foot);
    ctx.scale(size / 100, size / 100);
    const snow = night ? '#eaf1f5' : '#ffffff';
    const shade = night ? '#b7c7d2' : '#ddd5c8';
    const ball = (cx: number, cy: number, r: number) => {
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.fillStyle = snow;
      ctx.beginPath();
      ctx.arc(cx - r * 0.13, cy - r * 0.13, r, 0, TAU);
      ctx.fill();
      ctx.restore();
    };
    // Twigs for arms: they were laughing, once.
    ctx.strokeStyle = night ? '#a5713f' : '#7a4a22';
    ctx.lineCap = 'round';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-25, -40);
    ctx.lineTo(-47, -57);
    ctx.moveTo(-40, -52);
    ctx.lineTo(-43, -62);
    ctx.moveTo(25, -40);
    ctx.lineTo(47, -53);
    ctx.moveTo(40, -49);
    ctx.lineTo(46, -43);
    ctx.stroke();

    ball(0, -24, 30);
    // The jumper, too short.
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, -24, 30.5, 0, TAU);
    ctx.clip();
    ctx.fillStyle = RED;
    ctx.fillRect(-34, -60, 68, 44);
    ctx.fillStyle = CREAM;
    ctx.fillRect(-34, -41, 68, 14);
    ctx.strokeStyle = GREEN;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let i = 0; i <= 14; i += 1) ctx.lineTo(-35 + i * 5, i % 2 ? -38 : -30);
    ctx.stroke();
    ctx.strokeStyle = GOLD;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(-34, -20);
    ctx.lineTo(34, -20);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // The head follows the pointer.
    ctx.translate(gaze.x * 2.5, -65 + gaze.y * 1.5);
    ctx.rotate(gaze.x * 0.1);
    ball(0, 0, 20);
    ctx.fillStyle = '#2a1a14';
    const blink = !still && t % 5.3 < 0.13 ? 0.15 : 1;
    for (const eye of [-7, 7]) {
      ctx.beginPath();
      ctx.ellipse(eye + gaze.x * 4, -5 + gaze.y * 3, 2.5, 3 * blink, 0, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = '#2a1a14';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-6 + gaze.x * 3, 10 + gaze.y * 2);
    ctx.quadraticCurveTo(gaze.x * 3, 7 + gaze.y * 2, 6 + gaze.x * 3, 10 + gaze.y * 2);
    ctx.stroke();
    ctx.fillStyle = '#ef7a22';
    ctx.beginPath();
    ctx.moveTo(gaze.x * 4, -1 + gaze.y * 2);
    ctx.lineTo(gaze.x * 4, 5 + gaze.y * 2);
    ctx.lineTo(gaze.x * 17 + (gaze.x < 0 ? -8 : 8), 3 + gaze.y * 9);
    ctx.closePath();
    ctx.fill();
    // Its hat, with a bobble.
    ctx.fillStyle = GREEN;
    ctx.beginPath();
    ctx.arc(0, -11, 18, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = CREAM;
    ctx.beginPath();
    ctx.roundRect(-20, -15, 40, 8, 4);
    ctx.arc(0, -31, 6, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  return play(canvas, {
    still,
    // Snow is in no hurry: thirty pictures a second will do.
    pace: () => 0.03,
    slowest: 0.1,
    layout(w, h) {
      const r = seeded(24);
      sides = margins(w);
      flakes = Array.from({ length: Math.min(FLAKES, Math.round((w * h) / 13000)) }, () => ({
        x: r() * w,
        y: r() * h,
        near: r(),
        drift: r() * TAU,
        turn: r() * TAU,
        push: 0,
      }));
      let next = 0;
      hung = sides.flatMap(({ left, right }, side) => {
        const wide = right - left;
        const across = Math.max(1, Math.floor(wide / 82));
        return Array.from({ length: across }, (_, i): Hung => {
          const size = Math.min(74, (wide / across) * 0.72) * (0.86 + r() * 0.2);
          // Long and short in turn, so that two neighbours do not touch.
          const low = (i + side) % 2 ? 0.36 : 0.14;
          return {
            x: left + (wide / across) * (i + 0.5),
            long: h * (low + r() * 0.12),
            size,
            which: next++ % DECORATIONS.length,
            angle: 0,
            speed: 0,
            from: 0.2 + r() * 0.7,
            phase: r() * TAU,
          };
        });
      });
    },
    moves({ w, h, t, dt, pointer }) {
      const moved = pointer.inside
        ? { x: seen.x < 0 ? 0 : pointer.x - seen.x, y: pointer.y - seen.y }
        : { x: 0, y: 0 };
      seen = pointer.inside ? { x: pointer.x, y: pointer.y } : { x: -999, y: -999 };

      for (const one of flakes) {
        const fall = 16 + one.near * 40;
        one.y += fall * dt;
        one.x += (Math.sin(t * 0.7 + one.drift) * 13 + one.push) * dt;
        one.turn += dt * 0.5;
        one.push *= Math.exp(-dt * 1.6);
        if (pointer.inside && Math.hypot(pointer.x - one.x, pointer.y - one.y) < 90) {
          one.push = Math.max(-160, Math.min(160, one.push + moved.x * 2.2));
        }
        if (one.y > h + 10) {
          one.y = -10;
          one.push = 0;
        }
        if (one.x < -12) one.x = w + 10;
        if (one.x > w + 12) one.x = -10;
      }

      for (const one of hung) {
        const foot = {
          x: one.x - Math.sin(one.angle) * (one.long + one.size / 2),
          y: Math.cos(one.angle) * (one.long + one.size / 2),
        };
        if (pointer.inside && Math.hypot(pointer.x - foot.x, pointer.y - foot.y) < one.size * 0.7) {
          one.speed -= (moved.x / one.long) * 3.2;
        }
        const breeze = Math.sin(t * 0.9 + one.phase) * 0.05;
        one.speed += (-one.angle * 9 - one.speed * 0.9 + breeze) * dt;
        one.speed = Math.max(-2.4, Math.min(2.4, one.speed));
        one.angle = Math.max(-0.6, Math.min(0.6, one.angle + one.speed * dt));
      }

      // It stands in the right margin: nearly everything is on its left.
      const goal = pointer.inside
        ? { x: Math.max(-1, Math.min(1, (pointer.x - w) / (w * 0.5) + 0.2)), y: pointer.y / h - 1 }
        : { x: 0, y: 0 };
      gaze.x += (goal.x - gaze.x) * Math.min(1, dt * 4);
      gaze.y += (goal.y - gaze.y) * Math.min(1, dt * 4);
      return true;
    },
    paint(stage) {
      const { ctx, w, h, t } = stage;
      snowfall(stage);
      if (sides.length === 0) return;
      const wide = sides[0]!.right;
      const size = Math.min(wide * 0.92, 170, h * 0.24);
      const rise = still ? 1 : easeOut(step(t, 0.1, 0.7));
      ctx.save();
      ctx.translate(0, (1 - rise) * size * 1.4);
      const bank = Math.min(wide, 300);
      drift(ctx, 0, 1, bank, h);
      drift(ctx, w, -1, bank, h);
      tree(ctx, Math.min(wide * 0.46, size * 0.6), h - bank * 0.24, size, t);
      snowman(ctx, w - Math.min(wide * 0.48, size * 0.6), h - bank * 0.2, size, t);
      ctx.restore();
      for (const one of hung) hang(ctx, one, t);
    },
  });
}

/** What the label sewn on the jumper says, by day of the week. */
const LABELS = [
  '100 % acrylique',
  'Taille unique, trop grand',
  'Laver à froid, comme la blague',
  '0 % laine, 0 % drôle',
  'Tricoté sans regarder',
  'Ne pas repasser la blague',
  'Porté une fois par an',
] as const;

const KNITTED = 1.15;
const LIT = 1.3;

function opening(canvas: HTMLCanvasElement, night: boolean, label: string) {
  const whole = document.createElement('canvas');
  const wool = whole.getContext('2d');
  let of: Jumper | null = null;
  let scale = 1;

  function measure(w: number, h: number) {
    of = jumper(w, h);
    scale = Math.min(1.5, window.devicePixelRatio || 1);
    whole.width = Math.ceil(w * scale);
    whole.height = Math.ceil((h + of.tall * 2) * scale);
    wool!.setTransform(scale, 0, 0, scale, 0, 0);
    drawJumper(wool!, of, night);
  }

  /** The part of the jumper between two rows and two columns (px). */
  function piece(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
    if (w <= 0 || h <= 0) return;
    ctx.drawImage(whole, x * scale, y * scale, w * scale, h * scale, x, y, w, h);
  }

  function needle(ctx: CanvasRenderingContext2D, x: number, y: number, turn: number, long: number) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.fillStyle = 'rgb(42 26 20 / 0.25)';
    ctx.fillRect(3, -1, long, 9);
    ctx.fillStyle = night ? '#d9a65c' : '#c98d3f';
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(6, -5);
    ctx.lineTo(long, -5);
    ctx.lineTo(long, 5);
    ctx.lineTo(6, 5);
    ctx.fill();
    ctx.fillStyle = 'rgb(255 255 255 / 0.4)';
    ctx.fillRect(6, -3, long - 6, 2);
    ctx.fillStyle = RED;
    ctx.beginPath();
    ctx.arc(long, 0, 12, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  /** The thread, crimped by the stitches it comes from. */
  function thread(ctx: CanvasRenderingContext2D, from: Point, to: Point, crimp: number) {
    const long = Math.hypot(to.x - from.x, to.y - from.y);
    const across = { x: -(to.y - from.y) / long, y: (to.x - from.x) / long };
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    const steps = Math.max(8, Math.ceil(long / 5));
    for (let i = 1; i <= steps; i += 1) {
      const p = i / steps;
      const off = Math.sin(p * long * 0.16) * crimp * (1 - p) + Math.sin(p * Math.PI) * long * 0.06;
      ctx.lineTo(
        from.x + (to.x - from.x) * p + across.x * off,
        from.y + (to.y - from.y) * p + across.y * off,
      );
    }
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = night ? '#174730' : '#8f1720';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.strokeStyle = night ? '#2f7a52' : '#d23a45';
    ctx.lineWidth = 5;
    ctx.stroke();
  }

  /** Where the work is: so many rows at each pass, one way then the other. */
  function pass(p: number, passes: number, w: number) {
    const at = Math.min(passes - 0.0001, p * passes);
    const index = Math.floor(at);
    const along = easeInOut(at - index);
    return { index, x: (index % 2 ? 1 - along : along) * w, back: index % 2 === 1 };
  }

  function lights({ ctx, w, h, t }: Stage) {
    const { nose, bulbs, cell, under } = of!;
    const on = step(t, LIT, 0.18);
    if (on > 0) {
      bulbs.forEach(({ x, y }, i) => {
        const lit = clamp((t - LIT) * 7 - i * 0.12) * (0.7 + 0.3 * Math.sin(t * 5 + i * 1.7));
        if (lit <= 0) return;
        const colour = BULBS[i % BULBS.length]!;
        ctx.fillStyle = colour;
        ctx.globalAlpha = lit * 0.3;
        ctx.beginPath();
        ctx.arc(x, y, cell * 0.95, 0, TAU);
        ctx.fill();
        ctx.globalAlpha = Math.min(1, lit + 0.2);
        ctx.beginPath();
        ctx.arc(x, y, cell * 0.42, 0, TAU);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
      const beat = on * (0.8 + 0.2 * Math.sin(t * 6));
      const glow = ctx.createRadialGradient(nose.x, nose.y, 0, nose.x, nose.y, cell * 7);
      glow.addColorStop(0, `rgb(255 120 90 / ${0.85 * beat})`);
      glow.addColorStop(0.25, `rgb(255 70 50 / ${0.42 * beat})`);
      glow.addColorStop(1, 'rgb(255 60 40 / 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(nose.x - cell * 7, nose.y - cell * 7, cell * 14, cell * 14);
      ctx.fillStyle = '#ff5648';
      ctx.beginPath();
      ctx.arc(nose.x, nose.y, cell * 1.5 * (0.6 + 0.4 * overshoot(on)), 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgb(255 255 255 / 0.8)';
      ctx.beginPath();
      ctx.arc(nose.x - cell * 0.5, nose.y - cell * 0.5, cell * 0.34, 0, TAU);
      ctx.fill();
    }

    // The label, sewn askew.
    const sewn = step(t, KNITTED + 0.05, 0.3);
    if (sewn === 0) return;
    const size = Math.min(26, w * 0.047, h * 0.045);
    ctx.save();
    ctx.translate(w / 2, under + size * 1.05);
    ctx.rotate(-0.025 + (1 - easeOut(sewn)) * 0.3);
    ctx.scale(1.5 - easeOut(sewn) * 0.5, 1.5 - easeOut(sewn) * 0.5);
    ctx.globalAlpha = sewn;
    ctx.font = `700 ${size}px "DM Sans"`;
    const wide = ctx.measureText(label).width + size * 2.4;
    ctx.fillStyle = 'rgb(42 10 12 / 0.35)';
    ctx.fillRect(-wide / 2 + 3, -size + 5, wide, size * 2);
    ctx.fillStyle = CREAM;
    ctx.fillRect(-wide / 2, -size, wide, size * 2);
    ctx.strokeStyle = RED;
    ctx.lineWidth = 2;
    for (const side of [-1, 1]) {
      const x = side * (wide / 2 - size * 0.45);
      for (let i = -2; i <= 2; i += 1) {
        ctx.beginPath();
        ctx.moveTo(x - 4, i * size * 0.34 - 3);
        ctx.lineTo(x + 4, i * size * 0.34 + 3);
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#2a1a14';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, size * 0.06);
    ctx.restore();
  }

  /** How far the knitting had gone when it was cut short (s). */
  let stopped = Infinity;

  return cover(canvas, 1.05, (stage, leaving) => {
    const { ctx, w, h } = stage;
    if (leaving === 0) stopped = stage.t;
    const t = Math.min(stage.t, leaving > 0 && stopped < KNITTED ? stopped : Infinity);
    if (!wool) return;
    if (!of || Math.abs(of.columns * of.cell - w) > 1 || of.rows * of.tall < h) measure(w, h);
    const long = Math.min(w * 0.42, 460);

    // Half a jumper does not unravel: it fades.
    if (t < KNITTED) canvas.style.opacity = String(1 - clamp(leaving * 3));
    else if (leaving > 0) {
      // Unravelled from the collar down.
      const passes = 9;
      const work = pass(leaving, passes, w);
      const deep = h / passes + 1;
      const y = work.index * deep;
      piece(ctx, 0, y + deep, w, h - y);
      if (work.back) piece(ctx, 0, y, work.x, deep);
      else piece(ctx, work.x, y, w - work.x, deep);
      // The bulbs and the label go with their rows.
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, y + deep, w, h);
      ctx.rect(work.back ? 0 : work.x, y, work.back ? work.x : w - work.x, deep);
      ctx.clip();
      lights(stage);
      ctx.restore();
      if (leaving < 1) thread(ctx, { x: work.x, y: y + deep * 0.7 }, { x: w * 0.86, y: -30 }, 7);
      return;
    }

    ctx.fillStyle = night ? '#0f2118' : '#f6efe3';
    ctx.fillRect(0, 0, w, h);
    if (t >= KNITTED) {
      piece(ctx, 0, 0, w, h);
      lights(stage);
      return;
    }
    const passes = 8;
    const work = pass(easeOut(t / KNITTED) * 0.5 + (t / KNITTED) * 0.5, passes, w);
    const deep = h / passes + 1;
    const y = h - (work.index + 1) * deep;
    piece(ctx, 0, y + deep, w, h - y);
    if (work.back) piece(ctx, work.x, y, w - work.x, deep);
    else piece(ctx, 0, y, work.x, deep);
    const click = Math.sin(t * 60) * 0.09;
    const tip = { x: work.x, y: y + deep * 0.55 };
    thread(ctx, tip, { x: w * 0.9, y: -30 }, 0);
    needle(ctx, tip.x + 6, tip.y, -0.62 + click, long);
    needle(ctx, tip.x - 6, tip.y + 4, Math.PI + 0.62 - click, long);
  });
}

export const scenery: Scenery = {
  fonts: ['700 26px "DM Sans"'],
  hold: 2350,
  page,
  cover: (canvas, { night }) => opening(canvas, night, LABELS[new Date().getDay()]!),
};
