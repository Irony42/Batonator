import { seeded } from '../seeded';
import { alpha } from './landscape';
import { paintOf, type Look } from './looks';

// What the air carries in each season, drawn once and stamped many times: leaves, petals,
// snowflakes, dandelion seeds, butterfly wings, glows.

/** A picture drawn once, then stamped all over the air. */
export type Sprite = HTMLCanvasElement;

const SIZE = 96;

type Draw = (ctx: CanvasRenderingContext2D) => void;

/** `draw` works on a square from -1 to 1. */
function sprite(draw: Draw, size = SIZE): Sprite {
  const image = document.createElement('canvas');
  image.width = size;
  image.height = size;
  const ctx = image.getContext('2d')!;
  ctx.translate(size / 2, size / 2);
  ctx.scale(size / 2, size / 2);
  draw(ctx);
  return image;
}

/**
 * Out of focus, for what passes right in front of the reader: the same picture many times over,
 * spread on a disc (Safari has no blur filter on a canvas).
 */
export function blurred(image: Sprite): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const taps = 64;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 1 / taps;
  for (let i = 0; i < taps; i += 1) {
    const reach = 15 * Math.sqrt((i + 0.5) / taps);
    ctx.drawImage(image, 17 + Math.cos(i * 2.4) * reach, 17 + Math.sin(i * 2.4) * reach, 94, 94);
  }
  return canvas;
}

/* ------------------------------------------------------------------ leaves */

type Shape = 'maple' | 'oak' | 'beech' | 'ginkgo';

const MAPLE = [
  [0, -0.95],
  [0.13, -0.6],
  [0.33, -0.7],
  [0.28, -0.32],
  [0.76, -0.5],
  [0.66, -0.26],
  [0.94, -0.08],
  [0.5, 0.1],
  [0.56, 0.32],
  [0.08, 0.28],
] as const;

function outline(ctx: CanvasRenderingContext2D, shape: Shape) {
  ctx.beginPath();
  if (shape === 'maple') {
    MAPLE.forEach(([x, y]) => ctx.lineTo(x, y));
    [...MAPLE].reverse().forEach(([x, y]) => ctx.lineTo(-x, y));
  } else if (shape === 'oak') {
    for (let i = 0; i <= 80; i += 1) {
      const a = (i / 40) * Math.PI;
      const y = Math.cos(a) * 0.72 - 0.12;
      const lobes = 0.8 + 0.26 * Math.cos(y * 17);
      ctx.lineTo(Math.sin(a) * 0.52 * lobes * (1 - y * 0.35), y);
    }
  } else if (shape === 'beech') {
    ctx.moveTo(0, -0.92);
    ctx.bezierCurveTo(0.62, -0.5, 0.56, 0.24, 0, 0.55);
    ctx.bezierCurveTo(-0.56, 0.24, -0.62, -0.5, 0, -0.92);
  } else {
    ctx.moveTo(0, 0.42);
    ctx.bezierCurveTo(0.2, 0.1, 0.7, 0, 0.92, -0.26);
    ctx.bezierCurveTo(0.7, -0.62, 0.34, -0.74, 0.07, -0.66);
    ctx.lineTo(0, -0.4);
    ctx.lineTo(-0.07, -0.66);
    ctx.bezierCurveTo(-0.34, -0.74, -0.7, -0.62, -0.92, -0.26);
    ctx.bezierCurveTo(-0.7, 0, -0.2, 0.1, 0, 0.42);
  }
  ctx.closePath();
}

function leaf(shape: Shape, from: string, to: string): Sprite {
  return sprite((ctx) => {
    const fill = ctx.createLinearGradient(-0.6, -0.8, 0.6, 0.6);
    fill.addColorStop(0, to);
    fill.addColorStop(1, from);
    ctx.strokeStyle = from;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 0.07;
    ctx.beginPath();
    ctx.moveTo(0, 0.2);
    ctx.quadraticCurveTo(0.03, 0.6, 0.14, 0.92);
    ctx.stroke();
    outline(ctx, shape);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 0.05;
    ctx.stroke();
    // One half in the shade, then the veins.
    ctx.save();
    ctx.clip();
    ctx.fillStyle = 'rgb(60 10 0 / 0.13)';
    ctx.fillRect(0, -1, 1, 2);
    ctx.strokeStyle = 'rgb(255 240 200 / 0.55)';
    ctx.lineWidth = 0.035;
    ctx.beginPath();
    const heart = shape === 'ginkgo' ? 0.42 : 0.3;
    for (const [x, y] of shape === 'ginkgo'
      ? [
          [-0.8, -0.3],
          [-0.45, -0.6],
          [-0.12, -0.6],
          [0.12, -0.6],
          [0.45, -0.6],
          [0.8, -0.3],
        ]
      : shape === 'maple'
        ? [
            [0, -0.85],
            [0.62, -0.42],
            [-0.62, -0.42],
            [0.8, -0.06],
            [-0.8, -0.06],
          ]
        : [[0, -0.85]]) {
      ctx.moveTo(0, heart);
      ctx.lineTo(x!, y!);
    }
    if (shape === 'oak' || shape === 'beech') {
      for (let y = -0.55; y < 0.35; y += 0.2) {
        ctx.moveTo(0, y + 0.14);
        ctx.lineTo(0.42, y - 0.06);
        ctx.moveTo(0, y + 0.14);
        ctx.lineTo(-0.42, y - 0.06);
      }
    }
    ctx.stroke();
    ctx.restore();
  });
}

function petal(from: string, to: string): Sprite {
  return sprite((ctx) => {
    const fill = ctx.createLinearGradient(0, 0.8, 0, -0.8);
    fill.addColorStop(0, from);
    fill.addColorStop(0.55, to);
    fill.addColorStop(1, '#ffffff');
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(0, 0.85);
    ctx.bezierCurveTo(0.75, 0.35, 0.72, -0.6, 0.2, -0.82);
    ctx.lineTo(0, -0.62);
    ctx.lineTo(-0.2, -0.82);
    ctx.bezierCurveTo(-0.72, -0.6, -0.75, 0.35, 0, 0.85);
    ctx.fill();
    ctx.strokeStyle = alpha(from, 0.5);
    ctx.lineWidth = 0.035;
    ctx.beginPath();
    for (const x of [-0.26, 0, 0.26]) {
      ctx.moveTo(0, 0.7);
      ctx.quadraticCurveTo(x * 1.4, 0.1, x, -0.42);
    }
    ctx.stroke();
  });
}

function blossom(from: string, to: string): Sprite {
  return sprite((ctx) => {
    for (let i = 0; i < 5; i += 1) {
      ctx.save();
      ctx.rotate((i / 5) * Math.PI * 2);
      const fill = ctx.createLinearGradient(0, 0, 0, -0.9);
      fill.addColorStop(0, from);
      fill.addColorStop(0.5, to);
      fill.addColorStop(1, '#ffffff');
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(0.52, -0.3, 0.46, -0.85, 0.1, -0.9);
      ctx.lineTo(0, -0.78);
      ctx.lineTo(-0.1, -0.9);
      ctx.bezierCurveTo(-0.46, -0.85, -0.52, -0.3, 0, 0);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#ffd24d';
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.05, 0, 7);
      ctx.fill();
    }
  });
}

/* ------------------------------------------------------------------ snow */

/** No two alike: each crystal grows its own six arms. */
function crystal(seed: number, colour: string): Sprite {
  const r = seeded(seed);
  const twigs = Array.from({ length: 2 + Math.floor(r() * 3) }, () => ({
    at: 0.25 + r() * 0.6,
    length: 0.14 + r() * 0.24,
  }));
  const plate = r() < 0.5 ? 0.16 + r() * 0.16 : 0;
  return sprite((ctx) => {
    ctx.strokeStyle = colour;
    ctx.lineCap = 'round';
    ctx.lineWidth = 0.075;
    for (let i = 0; i < 6; i += 1) {
      ctx.save();
      ctx.rotate((i / 6) * Math.PI * 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -0.92);
      for (const { at, length } of twigs) {
        ctx.moveTo(length * 0.85, -at - length * 0.6);
        ctx.lineTo(0, -at);
        ctx.lineTo(-length * 0.85, -at - length * 0.6);
      }
      if (plate) {
        ctx.moveTo(0, -plate);
        ctx.lineTo(Math.sin(Math.PI / 3) * plate, -Math.cos(Math.PI / 3) * plate);
      }
      ctx.stroke();
      ctx.restore();
    }
  });
}

/** A round glow, brighter in its heart: soft snowflakes, fireflies, embers. */
export function glowSprite(heart: string, colour: string, core = 0.16): Sprite {
  return sprite((ctx) => {
    const fill = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    fill.addColorStop(0, heart);
    fill.addColorStop(core, heart);
    fill.addColorStop(Math.min(0.95, core + 0.14), alpha(colour, 0.5));
    fill.addColorStop(1, alpha(colour, 0));
    ctx.fillStyle = fill;
    ctx.fillRect(-1, -1, 2, 2);
  }, 64);
}

/* ------------------------------------------------------------------ summer */

function dandelion(colour: string): Sprite {
  return sprite((ctx) => {
    ctx.strokeStyle = colour;
    ctx.lineWidth = 0.035;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 15; i += 1) {
      const a = -Math.PI / 2 + (i / 14 - 0.5) * 2.5;
      ctx.moveTo(0, -0.1);
      ctx.lineTo(Math.cos(a) * 0.72, -0.1 + Math.sin(a) * 0.72);
    }
    ctx.moveTo(0, -0.1);
    ctx.lineTo(0, 0.7);
    ctx.stroke();
    ctx.fillStyle = '#8a6a3a';
    ctx.beginPath();
    ctx.ellipse(0, 0.78, 0.05, 0.14, 0, 0, 7);
    ctx.fill();
  });
}

/** The right-hand wings, the body along the left edge of the square. */
function wings(outer: string, inner: string, edge: string): Sprite {
  return sprite((ctx) => {
    const fill = ctx.createRadialGradient(-0.9, 0, 0.1, -0.9, 0, 1.7);
    fill.addColorStop(0, inner);
    fill.addColorStop(1, outer);
    ctx.fillStyle = fill;
    ctx.strokeStyle = edge;
    ctx.lineWidth = 0.09;
    ctx.lineJoin = 'round';
    const fore = new Path2D(
      'M-0.95 -0.05 C-0.7 -0.8 0.3 -1.05 0.8 -0.82 C0.95 -0.5 0.5 0 -0.95 0.08Z',
    );
    const hind = new Path2D('M-0.95 0.05 C-0.2 -0.02 0.6 0.1 0.5 0.5 C0.4 0.9 -0.4 1 -0.95 0.2Z');
    for (const wing of [hind, fore]) {
      ctx.fill(wing);
      ctx.stroke(wing);
    }
    ctx.lineWidth = 0.03;
    ctx.beginPath();
    for (const [x, y] of [
      [0.6, -0.75],
      [0.55, -0.45],
      [0.2, -0.2],
      [0.35, 0.35],
      [0, 0.75],
    ] as const) {
      ctx.moveTo(-0.9, 0.05);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgb(255 255 255 / 0.85)';
    for (const [x, y] of [
      [0.68, -0.74],
      [0.66, -0.55],
      [0.36, 0.5],
      [0.2, 0.68],
    ] as const) {
      ctx.beginPath();
      ctx.arc(x, y, 0.055, 0, 7);
      ctx.fill();
    }
  });
}

/* ------------------------------------------------------------------ by season */

export function airOf(look: Look): Sprite[] {
  const { leaves, snow } = paintOf(look);
  switch (look.season) {
    case 'automne': {
      const shades = [...leaves!.mid, ...leaves!.light];
      const shapes: Shape[] = ['maple', 'oak', 'beech', 'maple', 'ginkgo'];
      return shades.map((colour, i) =>
        leaf(shapes[i % shapes.length]!, leaves!.dark[i % leaves!.dark.length]!, colour),
      );
    }
    case 'printemps':
      return [
        petal(leaves!.mid[0]!, leaves!.light[0]!),
        petal(leaves!.mid[1]!, leaves!.light[1]!),
        petal(leaves!.dark[2]!, leaves!.mid[1]!),
        petal(leaves!.mid[2]!, leaves!.light[3]!),
        blossom(leaves!.dark[0]!, leaves!.light[0]!),
      ];
    case 'hiver': {
      // Snow against a white sky: the crystals take a touch of blue.
      const ink = look.night ? '#e6f4ff' : '#7fa9cf';
      const soft = glowSprite('#ffffff', look.night ? '#cfe6f7' : snow!.shade, 0.34);
      return [soft, soft, soft, ...[11, 23, 37, 58, 71].map((seed) => crystal(seed, ink))];
    }
    case 'ete':
      return look.night
        ? [glowSprite('#fdffd8', '#d8f24a', 0.1)]
        : [dandelion('#ffffff'), glowSprite('#fffbe0', '#ffe27a', 0.12)];
  }
}

export function butterflies(): Sprite[] {
  return [
    wings('#f0641e', '#ffb03a', '#33150a'),
    wings('#2f6fe0', '#8fd0ff', '#10204a'),
    wings('#ffd23a', '#fff3a8', '#a87410'),
    wings('#ffffff', '#fff6e0', '#7a7f96'),
  ];
}
