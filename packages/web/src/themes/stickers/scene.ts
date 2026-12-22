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
  type Scenery,
  type Stage,
} from '../../components/scenery/stage';
import { DRAWINGS } from './drawings';

// Album de stickers: the free margins of the album fill up with stickers, one stuck after the
// other, and the pointer lifts their edges. It opens as a new packet does: torn, and they fly out.

interface Printed {
  outline: Path2D;
  prints: Path2D[];
}

let printed: Printed[] | null = null;
function sheet(): Printed[] {
  printed ??= DRAWINGS.map(({ outline, prints }) => ({
    outline: new Path2D(outline),
    prints: prints.map(([d]) => new Path2D(d)),
  }));
  return printed;
}

/**
 * A sticker, `lift` above the paper: from 0 (stuck) to 1 (in the hand), its shadow going with it.
 */
function drawSticker(
  ctx: CanvasRenderingContext2D,
  which: number,
  {
    x,
    y,
    size,
    turn,
    lift,
    night,
  }: { x: number; y: number; size: number; turn: number; lift: number; night: boolean },
) {
  const { fill, prints, says } = DRAWINGS[which]!;
  const { outline, prints: paths } = sheet()[which]!;
  const place = (dx: number, dy: number) => {
    ctx.translate(x + dx, y + dy);
    ctx.rotate(turn);
    ctx.scale((size / 100) * (1 + lift * 0.16), (size / 100) * (1 + lift * 0.16));
    ctx.translate(-50, -50);
  };
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  ctx.save();
  place(lift * 9, 3 + lift * 20);
  ctx.lineWidth = 12 + lift * 5;
  ctx.fillStyle = ctx.strokeStyle = night
    ? `rgb(0 0 0 / ${0.5 - lift * 0.26})`
    : `rgb(42 30 26 / ${0.24 - lift * 0.13})`;
  ctx.stroke(outline);
  ctx.restore();

  ctx.save();
  place(0, 0);
  ctx.lineWidth = 11;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke(outline);
  ctx.fillStyle = fill;
  ctx.fill(outline);
  prints.forEach(([, colour, line], i) => {
    if (line) {
      ctx.lineWidth = line;
      ctx.strokeStyle = colour;
      ctx.stroke(paths[i]!);
    } else {
      ctx.fillStyle = colour;
      ctx.fill(paths[i]!);
    }
  });
  if (says) {
    ctx.fillStyle = says.colour;
    ctx.font = `400 ${says.size}px Shrikhand`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(says.text, says.x, says.y);
  }
  // The light on the plastic.
  ctx.clip(outline);
  ctx.fillStyle = `rgb(255 255 255 / ${0.2 + lift * 0.2})`;
  ctx.beginPath();
  ctx.moveTo(-10 + lift * 40, 60);
  ctx.lineTo(50 + lift * 40, -10);
  ctx.lineTo(66 + lift * 40, -10);
  ctx.lineTo(-10 + lift * 40, 80);
  ctx.fill();
  ctx.restore();
}

interface Stuck {
  x: number;
  y: number;
  size: number;
  turn: number;
  which: number;
  /** Seconds since the hand brought it; negative: still in the packet. */
  age: number;
  /** How much the pointer lifts it, 0 to 1. */
  lift: number;
}

const STICK = 0.42;
/** One sticker goes and another takes its place, this often (s). */
const SWAP = 7;

function page(canvas: HTMLCanvasElement, { night, still }: Look) {
  let stuck: Stuck[] = [];
  let next = 0;
  /** Whose turn it is to go: all of them, in no visible order. */
  let order: number[] = [];
  let turn = 0;
  let swap = SWAP;
  let rest = 0;

  return play(canvas, {
    still,
    layout(w, h) {
      const r = seeded(33);
      next = 0;
      stuck = margins(w).flatMap(({ left, right }) => {
        const wide = right - left;
        const across = Math.max(1, Math.floor(wide / 118));
        const down = Math.max(1, Math.floor(h / 128));
        return Array.from({ length: across * down }, (_, i): Stuck => {
          const cell = wide / across;
          const size = Math.min(92, cell * 0.66) * (0.82 + r() * 0.2);
          return {
            x: left + cell * ((i % across) + 0.5) + (r() - 0.5) * Math.max(0, cell - size - 22),
            y: (h / down) * (Math.floor(i / across) + 0.5) + (r() - 0.5) * 44,
            size,
            turn: (r() - 0.5) * 0.7,
            which: next++ % DRAWINGS.length,
            age: still ? 9 : -0.3 - r() * 2.6,
            lift: 0,
          };
        });
      });
      order = stuck
        .map((_, i) => ({ i, at: r() }))
        .sort((a, b) => a.at - b.at)
        .map(({ i }) => i);
      swap = SWAP;
    },
    moves({ dt, pointer }) {
      let moving = false;
      for (const one of stuck) {
        one.age += dt;
        if (one.age > 0 && one.age < STICK + 0.1) moving = true;
        const near =
          pointer.inside && Math.hypot(pointer.x - one.x, pointer.y - one.y) < one.size * 0.62;
        const goal = near ? 1 : 0;
        if (Math.abs(goal - one.lift) > 0.01) {
          one.lift += (goal - one.lift) * Math.min(1, dt * 11);
          moving = true;
        } else {
          one.lift = goal;
        }
      }
      swap -= dt;
      if (swap <= 0 && stuck.length > 0) {
        swap = SWAP;
        const one = stuck[order[turn++ % order.length]!]!;
        Object.assign(one, { which: next++ % DRAWINGS.length, age: 0, turn: -one.turn });
        moving = true;
      }
      rest = moving ? 2 : rest - 1;
      return rest > 0;
    },
    paint({ ctx }) {
      for (const { x, y, size, turn: tilt, which, age, lift } of stuck) {
        if (age <= 0) continue;
        const p = easeOut(clamp(age / STICK));
        ctx.globalAlpha = Math.min(1, p * 2);
        drawSticker(ctx, which, {
          x,
          y: y - (1 - p) * 26,
          size: size * (1 + (1 - p) * 0.55),
          turn: tilt + (1 - p) * 0.5 + lift * 0.1,
          lift: Math.max(lift, 1 - p),
          night,
        });
      }
      ctx.globalAlpha = 1;
    },
  });
}

const LINES = [
  '5 stickers pourris',
  'Nouvelle collection',
  '5 stickers, 0 drôle',
  'Doubles garantis',
  'Avec une brillante dedans',
  'Édition du vendredi',
  'Série week-end',
] as const;

const TEAR = 0.72;
const BURST = 1.12;
const CUT = 0.15;

function opening(canvas: HTMLCanvasElement, night: boolean, line: string) {
  const r = seeded(5);
  const flying = Array.from({ length: 26 }, (_, i) => ({
    which: i % DRAWINGS.length,
    way: (i / 26) * Math.PI * 2 + (r() - 0.5) * 0.3,
    far: 0.42 + r() * 0.62,
    spin: (r() - 0.5) * 5,
    size: 0.7 + r() * 0.5,
    late: r() * 0.16,
  }));
  /** A picture of the album's cover, turned as a page at the end. */
  const sheetOf = document.createElement('canvas');
  const flat = sheetOf.getContext('2d');
  let taken = false;

  function packet(
    ctx: CanvasRenderingContext2D,
    wide: number,
    tall: number,
    part: 'top' | 'body',
    shine: number,
  ) {
    ctx.save();
    const edge = tall * CUT;
    const path = new Path2D();
    if (part === 'top') {
      for (let i = 0; i <= 15; i += 1) {
        path.lineTo(-wide / 2 + (wide / 15) * i, -tall / 2 - (i % 2 ? 9 : 0));
      }
      path.lineTo(wide / 2, -tall / 2 + edge);
      for (let i = 10; i >= 0; i -= 1) {
        path.lineTo(-wide / 2 + (wide / 10) * i, -tall / 2 + edge + (i % 2 ? 5 : -3));
      }
    } else {
      for (let i = 0; i <= 10; i += 1) {
        path.lineTo(-wide / 2 + (wide / 10) * i, -tall / 2 + edge + (i % 2 ? 5 : -3));
      }
      path.lineTo(wide / 2, tall / 2);
      for (let i = 15; i >= 0; i -= 1)
        path.lineTo(-wide / 2 + (wide / 15) * i, tall / 2 + (i % 2 ? 9 : 0));
    }
    path.closePath();
    const foil = ctx.createLinearGradient(-wide / 2, -tall / 2, wide / 2, tall / 2);
    foil.addColorStop(0, '#ff5a3c');
    foil.addColorStop(0.5, '#ff8fb1');
    foil.addColorStop(1, '#c8a8ff');
    ctx.fillStyle = foil;
    ctx.fill(path);
    ctx.clip(path);

    // The crimped strips, top and bottom.
    ctx.fillStyle = 'rgb(255 255 255 / 0.28)';
    for (let i = 0; i < 4; i += 1) {
      ctx.fillRect(-wide / 2, -tall / 2 + 4 + i * 6, wide, 2);
      ctx.fillRect(-wide / 2, tall / 2 - 6 - i * 6, wide, 2);
    }
    // The light runs over the foil.
    const at = -wide * 1.4 + shine * wide * 2.8;
    const light = ctx.createLinearGradient(at - wide * 0.35, -40, at + wide * 0.35, 40);
    light.addColorStop(0, 'rgb(255 255 255 / 0)');
    light.addColorStop(0.42, 'rgb(255 226 122 / 0.5)');
    light.addColorStop(0.5, 'rgb(255 255 255 / 0.85)');
    light.addColorStop(0.58, 'rgb(124 200 255 / 0.5)');
    light.addColorStop(1, 'rgb(255 255 255 / 0)');
    ctx.fillStyle = light;
    ctx.fillRect(-wide / 2, -tall / 2 - 10, wide, tall + 20);
    ctx.restore();
    if (part === 'top') return;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.save();
    ctx.translate(0, -tall * 0.17);
    ctx.rotate(-0.07);
    ctx.font = `400 ${wide * 0.185}px Shrikhand`;
    ctx.lineWidth = wide * 0.05;
    ctx.strokeStyle = '#ffffff';
    ctx.strokeText('Batonator', 0, 0);
    ctx.fillStyle = '#2a1e1a';
    ctx.fillText('Batonator', 0, 0);
    ctx.restore();
    drawSticker(ctx, 1, {
      x: 0,
      y: tall * 0.11,
      size: wide * 0.42,
      turn: 0.12,
      lift: 0.1,
      night: false,
    });
    ctx.font = `800 ${wide * 0.066}px "Bricolage Grotesque"`;
    const label = ctx.measureText(line).width + wide * 0.12;
    ctx.fillStyle = '#2a1e1a';
    ctx.beginPath();
    ctx.roundRect(-label / 2, tall * 0.33, label, wide * 0.13, wide * 0.065);
    ctx.fill();
    ctx.fillStyle = '#ffe27a';
    ctx.fillText(line, 0, tall * 0.33 + wide * 0.068);
  }

  function table({ ctx, w, h, t }: Stage) {
    // The album's cover.
    ctx.fillStyle = night ? '#2a2945' : '#7cc8ff';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = night ? 'rgb(255 255 255 / 0.05)' : 'rgb(255 255 255 / 0.22)';
    const gap = 46;
    for (let row = 0; row * gap < h + gap; row += 1) {
      for (let column = 0; column * gap < w + gap; column += 1) {
        ctx.beginPath();
        ctx.arc(column * gap + (row % 2) * (gap / 2), row * gap, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = 'rgb(42 30 26 / 0.16)';
    ctx.fillRect(0, 0, Math.min(34, w * 0.04), h);

    const wide = Math.min(320, w * 0.62, h * 0.46);
    const tall = wide * 1.36;
    const drop = step(t, 0, 0.42);
    // It shivers before it gives way.
    const shiver = t > TEAR - 0.22 && t < BURST ? Math.sin(t * 85) * 0.018 : 0;
    const torn = easeInOut(step(t, TEAR, BURST - TEAR));
    const out = step(t, BURST, 1);
    ctx.save();
    ctx.translate(w / 2, h / 2 - (1 - overshoot(drop)) * h * 0.8 + out * tall * 0.1);
    ctx.rotate(-0.05 + shiver + (1 - drop) * 0.4);
    // Its shadow in two layers: a canvas blur costs a frame on a small machine.
    ctx.fillStyle = 'rgb(42 30 26 / 0.13)';
    ctx.fillRect(-wide / 2 + 2, -tall / 2 + tall * CUT + 14, wide + 6, tall * (1 - CUT) + 6);
    ctx.fillRect(-wide / 2 + 8, -tall / 2 + tall * CUT + 14, wide - 6, tall * (1 - CUT) + 1);
    packet(ctx, wide, tall, 'body', step(t, 0.3, 0.5));
    // The strip comes off from the left, then flies away.
    ctx.save();
    ctx.translate(wide / 2, -tall / 2 + tall * CUT);
    ctx.rotate(torn * 0.42 + out * 2.4);
    ctx.translate(
      -wide / 2 + out * w * 0.5,
      tall / 2 - tall * CUT - torn * 6 - Math.sin(out * Math.PI) * h * 0.3 + out * out * h,
    );
    packet(ctx, wide, tall, 'top', 0);
    ctx.restore();
    ctx.restore();

    if (t > BURST - 0.05) {
      const reach = Math.hypot(w, h) * 0.5;
      const from = { x: w / 2, y: h / 2 - tall * 0.42 };
      for (const { which, way, far, spin, size, late } of flying) {
        const p = easeOut(step(t, BURST - 0.05 + late, 0.62));
        if (p === 0) continue;
        const x = from.x + Math.cos(way) * reach * far * p;
        const y =
          from.y +
          Math.sin(way) * reach * far * p * 0.92 -
          Math.sin(p * Math.PI) * h * 0.1 +
          p * tall * 0.42;
        drawSticker(ctx, which, {
          x,
          y,
          size: Math.min(150, Math.max(66, w * 0.105)) * size * (0.3 + p * 0.7),
          turn: spin * (1 - p) + (way - Math.PI) * 0.12,
          lift: 1 - p,
          night,
        });
      }
      const flash = 1 - step(t, BURST, 0.25);
      if (flash > 0 && t > BURST) {
        ctx.fillStyle = `rgb(255 253 246 / ${flash * 0.75})`;
        ctx.fillRect(0, 0, w, h);
      }
    }
  }

  return cover(canvas, 0.95, (stage, leaving) => {
    const { ctx, w, h } = stage;
    if (leaving === 0 || !flat) {
      if (leaving < 1) table(stage);
      return;
    }
    // The cover of the album opens, on its hinge at the left.
    if (!taken) {
      taken = true;
      sheetOf.width = Math.ceil(w);
      sheetOf.height = Math.ceil(h);
      table({ ...stage, ctx: flat });
    }
    const turn = easeInOut(leaving) * Math.PI * 0.56;
    const away = w * 1.5;
    const slice = Math.max(4, Math.ceil(w / 160));
    for (let x = 0; x < w; x += slice) {
      const see = (at: number) => away / (away - Math.sin(turn) * at);
      const from = x * Math.cos(turn) * see(x);
      const to = (x + slice) * Math.cos(turn) * see(x + slice);
      if (to <= from) continue;
      const tall = h * see(x + slice / 2);
      ctx.drawImage(sheetOf, x, 0, slice, h, from, (h - tall) / 2, to - from + 1, tall);
    }
    const edge = w * Math.cos(turn) * (away / (away - Math.sin(turn) * w));
    if (edge > 0) {
      const shade = ctx.createLinearGradient(edge, 0, edge + w * 0.16, 0);
      shade.addColorStop(0, `rgb(42 30 26 / ${0.34 * (1 - leaving)})`);
      shade.addColorStop(1, 'rgb(42 30 26 / 0)');
      ctx.fillStyle = `rgb(42 30 26 / ${Math.sin(turn) * 0.22})`;
      ctx.fillRect(0, 0, edge, h);
      ctx.fillStyle = shade;
      ctx.fillRect(edge, 0, w * 0.16, h);
    }
  });
}

export const scenery: Scenery = {
  fonts: ['400 100px Shrikhand', '800 100px "Bricolage Grotesque"'],
  hold: 2050,
  page,
  cover: (canvas, { night }) => opening(canvas, night, LINES[new Date().getDay()]!),
};
