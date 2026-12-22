import { seeded } from '../seeded';
import { paintOf, type Look, type Paint, type Shades } from './looks';

// The valley of the Saison theme, painted once on canvas with thousands of small brush strokes:
// the sky, the far side (mountains, hills, lake, cottage), then the great tree and the ground in
// front. The same valley all year: only its colours and what grows there change.

export type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
type Random = () => number;

/** Where things stand on a screen of this size, in CSS pixels. */
export interface Stage {
  w: number;
  h: number;
  /** Scale of the drawings: 1 on a 1440 × 900 screen. */
  u: number;
  horizon: number;
  /** The great tree's foot, and the cottage's: in the margins of the page when it has some. */
  tree: { x: number; y: number; height: number };
  house: { x: number; y: number };
  lake: { x: number; y: number; rx: number; ry: number };
  ground: number;
}

/** The page's column (styles/tokens.css, .app). */
const COLUMN = 1120;

export function stageOf(w: number, h: number): Stage {
  const u = Math.max(0.55, Math.min(1.35, Math.min(w / 1100, h / 900)));
  const horizon = h * 0.6;
  const margin = (w - COLUMN) / 2;
  const wide = margin > 90;
  return {
    w,
    h,
    u,
    horizon,
    tree: {
      x: wide ? w - margin * 0.46 : w * 0.84,
      y: h * 0.93,
      height: Math.min(h * 0.92, 860 * u),
    },
    house: { x: wide ? margin * 0.5 : w * 0.17, y: horizon + h * 0.13 },
    lake: { x: w * 0.46, y: horizon + h * 0.085, rx: w * 0.27, ry: h * 0.045 },
    ground: h * 0.87,
  };
}

const pick = <T>(r: Random, from: readonly T[]): T => from[Math.floor(r() * from.length)]!;
/** Around 0, mostly within ± 1. */
const spread = (r: Random) => r() + r() + r() - 1.5;

function dab(ctx: Ctx, x: number, y: number, rx: number, ry: number, angle: number) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
  ctx.fill();
}

function vertical(ctx: Ctx, top: number, bottom: number, stops: [number, string][]) {
  const gradient = ctx.createLinearGradient(0, top, 0, bottom);
  for (const [at, colour] of stops) gradient.addColorStop(at, colour);
  return gradient;
}

/** The same colour, see-through: every colour of looks.ts is written #rrggbb. */
export function alpha(colour: string, a: number): string {
  const n = parseInt(colour.slice(1), 16);
  return `rgb(${n >> 16} ${(n >> 8) & 255} ${n & 255} / ${a})`;
}

function glow(ctx: Ctx, x: number, y: number, r: number, colour: string, strength: number) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
  gradient.addColorStop(0, alpha(colour, strength));
  gradient.addColorStop(0.35, alpha(colour, strength * 0.4));
  gradient.addColorStop(1, alpha(colour, 0));
  ctx.fillStyle = gradient;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

/** Light added to what is there: a halo does not grey the blue around it. */
function shine(ctx: Ctx, x: number, y: number, r: number, colour: string, strength: number) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  glow(ctx, x, y, r, colour, strength);
  ctx.restore();
}

/** Where the sun or the moon hangs. */
export function lightOf(stage: Stage, paint: Paint) {
  return {
    x: paint.light.x * stage.w,
    y: paint.light.y * stage.horizon,
    r: paint.light.r * stage.u,
  };
}

/* ------------------------------------------------------------------ the sky */

export function paintSky(ctx: Ctx, stage: Stage, look: Look) {
  const { w, h, u, horizon } = stage;
  const paint = paintOf(look);
  const r = seeded(4242);
  ctx.fillStyle = vertical(ctx, 0, horizon * 1.06, paint.sky);
  ctx.fillRect(0, 0, w, h);

  if (look.night) {
    if (look.season === 'ete') milkyWay(ctx, stage, r);
    const count = Math.round((w * horizon) / (look.season === 'automne' ? 5200 : 2300));
    for (let i = 0; i < count; i += 1) {
      const y = r() ** 1.4 * horizon * 0.95;
      const size = 0.4 + r() ** 5 * 1.7;
      ctx.fillStyle = `rgb(255 255 255 / ${(0.25 + r() * 0.65) * (1 - (y / horizon) * 0.7)})`;
      dab(ctx, r() * w, y, size, size, 0);
    }
  }

  const { x, y, r: radius } = lightOf(stage, paint);
  shine(ctx, x, y, radius * 9, paint.light.halo, look.night ? 0.34 : 0.75);
  shine(ctx, x, y, radius * 3, paint.light.halo, look.night ? 0.5 : 0.9);
  ctx.fillStyle = paint.light.colour;
  dab(ctx, x, y, radius, radius, 0);
  shine(ctx, x, y, radius * 1.5, '#ffffff', 0.5);
  if (look.night) moon(ctx, x, y, radius, paint, r);

  // Long thin clouds near the horizon catch its colour.
  ctx.save();
  for (let i = 0; i < 16; i += 1) {
    const cy = horizon * (0.62 + r() * 0.32);
    const cx = r() * w;
    const length = (120 + r() * 320) * u;
    ctx.fillStyle = alpha(
      look.night ? paint.sky[3]![1] : (paint.cloud?.light ?? '#ffffff'),
      0.1 + r() * 0.16,
    );
    for (let k = 0; k < 5; k += 1) {
      const part = length * (0.4 + r() * 0.6);
      dab(ctx, cx + spread(r) * length * 0.4, cy + spread(r) * 6 * u, part, (2 + r() * 4) * u, 0);
    }
  }
  ctx.restore();
}

function moon(ctx: Ctx, x: number, y: number, radius: number, paint: Paint, r: Random) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.clip();
  // The seas, then the shadow along one edge.
  for (let i = 0; i < 11; i += 1) {
    ctx.fillStyle = alpha(paint.light.halo, 0.14 + r() * 0.2);
    const size = radius * (0.1 + r() * 0.26);
    dab(
      ctx,
      x + spread(r) * radius * 0.75,
      y + spread(r) * radius * 0.75,
      size,
      size * 0.85,
      r() * 3,
    );
  }
  const shade = ctx.createRadialGradient(
    x - radius * 0.35,
    y - radius * 0.3,
    radius * 0.5,
    x,
    y,
    radius * 1.05,
  );
  shade.addColorStop(0, alpha(paint.light.halo, 0));
  shade.addColorStop(1, alpha(paint.light.halo, 0.6));
  ctx.fillStyle = shade;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  ctx.restore();
}

function milkyWay(ctx: Ctx, { w, horizon, u }: Stage, r: Random) {
  const at = (t: number) => ({ x: w * (0.08 + t * 0.86), y: horizon * (0.98 - t * 0.98) });
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 46; i += 1) {
    const { x, y } = at(r());
    const size = (70 + r() * 120) * u;
    glow(
      ctx,
      x + spread(r) * 50 * u,
      y + spread(r) * 34 * u,
      size,
      pick(r, ['#5a7fb8', '#7a6bb0', '#4aa0a8']),
      0.1,
    );
  }
  for (let i = 0; i < 2600; i += 1) {
    const { x, y } = at(r());
    const size = 0.3 + r() ** 4 * 1.1;
    ctx.fillStyle = `rgb(235 245 255 / ${0.12 + r() * 0.5})`;
    dab(ctx, x + spread(r) * 95 * u, y + spread(r) * 62 * u, size, size, 0);
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ the far side */

type Ridge = (x: number) => number;

/** Between -1 and 1, the same for the same x: a smooth, irregular wave. */
function ripple(x: number, seed: number): number {
  return (
    Math.sin(x * 0.031 + seed) * 0.5 +
    Math.sin(x * 0.083 + seed * 2.3) * 0.3 +
    Math.sin(x * 0.19 + seed * 4.1) * 0.2
  );
}

const PEAKS = [
  [0.35, 0.8, 0.3, 0.95, 0.42, 0.7, 0.25, 0.85, 0.4],
  [0.9, 0.35, 0.6, 0.3, 0.45, 0.95, 0.4, 0.55, 0.8],
];

/** Peaks: a line broken again and again, a little less each time. */
function mountainRidge(r: Random, peaks: number[], base: number, height: number, w: number): Ridge {
  let line = peaks.map((y) => y + spread(r) * 0.12);
  for (let rough = 0.13; rough > 0.004; rough *= 0.52) {
    line = line.flatMap((y, i) => {
      const next = line[i + 1];
      return next === undefined ? [y] : [y, (y + next) / 2 + spread(r) * rough];
    });
  }
  return (x) => {
    const at = Math.max(0, Math.min(0.9999, (x + 10) / (w + 20))) * (line.length - 1);
    const i = Math.floor(at);
    const y = line[i]! + (line[i + 1]! - line[i]!) * (at - i);
    return base - y * height;
  };
}

function hillRidge(r: Random, base: number, height: number, w: number): Ridge {
  const [p, q, s] = [r() * 10, r() * 10, r() * 10];
  return (x) =>
    base -
    height *
      (0.5 +
        0.3 * Math.sin((x / w) * 4.2 + p) +
        0.15 * Math.sin((x / w) * 9.1 + q) +
        0.05 * Math.sin((x / w) * 23 + s));
}

function under(ctx: Ctx, ridge: Ridge, { w, h }: Stage) {
  ctx.beginPath();
  ctx.moveTo(-10, h + 10);
  for (let x = -10; x <= w + 10; x += 4) ctx.lineTo(x, ridge(x));
  ctx.lineTo(w + 10, h + 10);
  ctx.closePath();
}

function mountains(ctx: Ctx, stage: Stage, paint: Paint) {
  const { w, h, horizon, u } = stage;
  paint.mountains.forEach((colour, i) => {
    const r = seeded(77 + i * 13);
    const height = h * (i ? 0.17 : 0.27);
    const base = horizon + h * 0.02;
    const ridge = mountainRidge(r, PEAKS[i]!, base, height, w);
    under(ctx, ridge, stage);
    ctx.fillStyle = vertical(ctx, base - height, base, [
      [0, colour],
      [1, paint.haze],
    ]);
    ctx.fill();
    // The slopes turned away from the light, then the snow of the peaks.
    for (let x = -2; x < w; x += 2) {
      const y = ridge(x);
      const slope = (ridge(x + 9 * u) - ridge(x - 9 * u)) / (18 * u);
      const dark = Math.max(0, Math.min(1, slope * 1.6 + 0.25 + ripple(x, i) * 0.35));
      const depth = (base - y) * (0.62 + ripple(x, 3 + i) * 0.2);
      ctx.fillStyle = vertical(ctx, y, y + depth, [
        [0, `rgb(20 30 60 / ${dark * (paint.peaks ? 0.22 : 0.17)})`],
        [1, 'rgb(20 30 60 / 0)'],
      ]);
      ctx.fillRect(x, y, 2, depth);
      if (paint.peaks) {
        const line = base - height * 0.42;
        const snow = (line - y) * (0.72 + ripple(x * 2.4, 7 + i) * 0.55);
        if (snow > 0) {
          ctx.fillStyle = vertical(ctx, y, y + snow, [
            [0, alpha(paint.peaks, 1 - dark * 0.5)],
            [0.8, alpha(paint.peaks, 0.85 - dark * 0.5)],
            [1, alpha(paint.peaks, 0)],
          ]);
          ctx.fillRect(x, y, 2, snow);
        }
      }
    }
  });
  ctx.fillStyle = vertical(ctx, horizon - h * 0.12, horizon + h * 0.03, [
    [0, alpha(paint.haze, 0)],
    [1, alpha(paint.haze, 0.75)],
  ]);
  ctx.fillRect(0, horizon - h * 0.12, w, h * 0.15);
}

/** A conifer or, away from winter, a round tree of the woods. */
function woodTree(
  ctx: Ctx,
  r: Random,
  x: number,
  y: number,
  size: number,
  paint: Paint,
  look: Look,
) {
  const conifer = look.season === 'hiver' || r() < (look.season === 'automne' ? 0.25 : 0.4);
  if (!conifer) {
    for (const [shades, count, dx, dy] of [
      [paint.forest.dark, 7, 0.08, 0.06],
      [paint.forest.mid, 7, 0, 0],
      [paint.forest.light, 4, -0.1, -0.12],
    ] as const) {
      for (let i = 0; i < count; i += 1) {
        ctx.fillStyle = pick(r, shades);
        const part = size * (0.12 + r() * 0.12);
        dab(
          ctx,
          x + (dx + spread(r) * 0.3) * size,
          y - size * (0.5 - dy) + spread(r) * size * 0.3,
          part,
          part * 0.85,
          r() * 3,
        );
      }
    }
    return;
  }
  const height = size * 1.7;
  const evergreen =
    look.season === 'automne' ? { ...paint.forest, mid: paint.forest.dark } : paint.forest;
  for (let tier = 0; tier < 7; tier += 1) {
    const top = y - height * (1 - tier * 0.125);
    const half = size * (0.09 + tier * 0.062);
    ctx.fillStyle = pick(r, tier % 2 ? evergreen.dark : evergreen.mid);
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.quadraticCurveTo(x + half * 0.5, top + height * 0.13, x + half, top + height * 0.21);
    ctx.quadraticCurveTo(x, top + height * 0.16, x - half, top + height * 0.21);
    ctx.quadraticCurveTo(x - half * 0.5, top + height * 0.13, x, top);
    ctx.fill();
    if (paint.snow) {
      ctx.fillStyle = alpha(paint.snow.light, look.night ? 0.55 : 0.95);
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.quadraticCurveTo(x - half * 0.45, top + height * 0.12, x - half, top + height * 0.2);
      ctx.quadraticCurveTo(
        x - half * 0.3,
        top + height * 0.13,
        x + half * 0.25,
        top + height * 0.1,
      );
      ctx.closePath();
      ctx.fill();
    }
  }
}

function strokesOn(
  ctx: Ctx,
  r: Random,
  ridge: Ridge,
  stage: Stage,
  colours: string[],
  options: { count: number; depth: number; size: number; opacity: number; upright?: boolean },
) {
  const { count, depth, size, opacity, upright } = options;
  for (let i = 0; i < count; i += 1) {
    const x = r() * stage.w;
    const down = r();
    const y = ridge(x) + down * depth;
    const scale = size * (0.5 + down);
    ctx.fillStyle = alpha(pick(r, colours), opacity * (0.4 + r() * 0.6));
    if (upright) dab(ctx, x, y, scale * 0.16, scale, spread(r) * 0.3);
    else dab(ctx, x, y, scale * 1.6, scale * 0.24, spread(r) * 0.12);
  }
}

export function paintFar(ctx: Ctx, stage: Stage, look: Look) {
  const paint = paintOf(look);
  const { w, h, u, horizon, lake } = stage;
  mountains(ctx, stage, paint);

  // The far hill and its woods.
  const r = seeded(913);
  const far = hillRidge(r, horizon + h * 0.035, h * 0.075, w);
  const woods = Math.round(w / (15 * u));
  for (let i = 0; i < woods; i += 1) {
    const x = r() * w;
    if (r() < 0.75) woodTree(ctx, r, x, far(x) + 5 * u, (15 + r() * 15) * u, paint, look);
  }
  under(ctx, far, stage);
  ctx.fillStyle = vertical(ctx, horizon - h * 0.03, horizon + h * 0.12, [
    [0, paint.hills[0]![0]],
    [1, paint.hills[0]![1]],
  ]);
  ctx.fill();
  strokesOn(ctx, r, far, stage, paint.grass, {
    count: Math.round(w * 0.9),
    depth: h * 0.2,
    size: 6 * u,
    opacity: 0.35,
  });
  ctx.fillStyle = vertical(ctx, horizon - h * 0.05, horizon + h * 0.09, [
    [0, alpha(paint.haze, 0.42)],
    [1, alpha(paint.haze, 0)],
  ]);
  under(ctx, (x) => far(x) - 22 * u, stage);
  ctx.fill();

  paintLake(ctx, stage, paint, look, r);

  // The middle hills, one on each side of the lake.
  const middle: Ridge = (x) => {
    const away = Math.min(1, Math.abs(x - lake.x) / (w * 0.5));
    const side = away * away * (3 - 2 * away);
    return horizon + h * (0.155 - 0.125 * side) + Math.sin(x / (90 * u)) * 3 * u;
  };
  const groves = Math.round(w / (60 * u));
  for (let i = 0; i < groves; i += 1) {
    const x = r() * w;
    const size = (34 + r() * 30) * u;
    const clear =
      Math.abs(x - lake.x) > lake.rx * 0.95 && Math.abs(x - stage.house.x) > 62 * u + size * 0.3;
    if (clear) woodTree(ctx, r, x, middle(x) + 8 * u, size, paint, look);
  }
  under(ctx, middle, stage);
  ctx.fillStyle = vertical(ctx, horizon + h * 0.03, horizon + h * 0.28, [
    [0, paint.hills[1]![0]],
    [1, paint.hills[1]![1]],
  ]);
  ctx.fill();
  strokesOn(ctx, r, middle, stage, paint.grass, {
    count: Math.round(w * 1.5),
    depth: h * 0.2,
    size: (look.season === 'ete' ? 11 : 8) * u,
    opacity: look.season === 'hiver' ? 0.5 : 0.7,
    upright: look.season === 'ete',
  });
  if (look.season === 'printemps' || look.season === 'automne') {
    flowerBands(ctx, r, middle, stage, look);
  }
  cottage(ctx, stage, paint, look, r);
}

/** Spring sows the hills with rows of tulips; autumn leaves its vines in rows. */
function flowerBands(ctx: Ctx, r: Random, ridge: Ridge, { w, h, u }: Stage, look: Look) {
  const day = !look.night;
  const rows =
    look.season === 'printemps'
      ? day
        ? ['#f0567f', '#ffd24d', '#ffffff', '#c86bd6', '#ff8a5c']
        : ['#a8487f', '#a5814f', '#9a8fc0', '#7a4a9c', '#a85a5c']
      : day
        ? ['#8c3a1c', '#b8551f', '#7a2f1a']
        : ['#3f1a12', '#54240f', '#33120e'];
  rows.forEach((colour, row) => {
    const down = h * (0.05 + row * 0.022);
    for (let i = 0; i < w / (3.2 * u); i += 1) {
      const x = r() * w * 0.46;
      if (r() < (x / (w * 0.46)) ** 2) continue;
      ctx.fillStyle = alpha(colour, 0.55 + r() * 0.45);
      const size = (1.6 + row * 0.5) * u;
      dab(ctx, x, ridge(x) + down + spread(r) * 3 * u, size, size * 0.9, 0);
    }
  });
}

function paintLake(ctx: Ctx, stage: Stage, paint: Paint, look: Look, r: Random) {
  const { lake, u } = stage;
  const edge = (a: number) => 1 + Math.sin(a * 3 + 1) * 0.07 + Math.sin(a * 5) * 0.05;
  ctx.save();
  ctx.beginPath();
  for (let a = 0; a < Math.PI * 2; a += 0.05) {
    ctx.lineTo(lake.x + Math.cos(a) * lake.rx * edge(a), lake.y + Math.sin(a) * lake.ry * edge(a));
  }
  ctx.closePath();
  ctx.fillStyle = vertical(ctx, lake.y - lake.ry, lake.y + lake.ry, [
    [0, paint.lake[0]],
    [1, paint.lake[1]],
  ]);
  ctx.fill();
  ctx.clip();
  const frozen = look.season === 'hiver';
  for (let i = 0; i < 90; i += 1) {
    ctx.fillStyle = alpha(r() < 0.6 ? paint.lake[0] : paint.haze, 0.1 + r() * 0.3);
    const x = lake.x + spread(r) * lake.rx * 0.8;
    const y = lake.y + (r() * 2 - 1) * lake.ry;
    dab(ctx, x, y, (12 + r() * 60) * u, (0.6 + r() * 1.6) * u, 0);
  }
  if (frozen) {
    // Skate marks on the ice.
    ctx.strokeStyle = alpha('#ffffff', look.night ? 0.25 : 0.8);
    ctx.lineWidth = 0.9 * u;
    for (let i = 0; i < 13; i += 1) {
      ctx.beginPath();
      const x = lake.x + spread(r) * lake.rx * 0.6;
      const y = lake.y + spread(r) * lake.ry * 0.6;
      ctx.ellipse(x, y, (24 + r() * 80) * u, (4 + r() * 10) * u, 0, r() * 6, r() * 6 + 2.4);
      ctx.stroke();
    }
  }
  ctx.restore();
  // The shore.
  for (let i = 0; i < 420; i += 1) {
    const a = r() * Math.PI * 2;
    ctx.fillStyle = alpha(pick(r, [...paint.grass, ...paint.hills[0]!]), 0.6);
    dab(
      ctx,
      lake.x + Math.cos(a) * lake.rx * edge(a) + spread(r) * 3 * u,
      lake.y + Math.sin(a) * lake.ry * edge(a) + spread(r) * 1.6 * u,
      (2 + r() * 7) * u,
      (0.8 + r() * 1.5) * u,
      0,
    );
  }
}

/** Where the smoke leaves the chimney. */
export function chimneyOf({ house, u }: Stage) {
  return { x: house.x + 21 * u, y: house.y - 71 * u };
}

function cottage(ctx: Ctx, stage: Stage, paint: Paint, look: Look, r: Random) {
  const { house, u } = stage;
  const c = paint.house;
  ctx.save();
  ctx.translate(house.x, house.y);
  ctx.scale(u, u);
  // Its path, winding down the hill.
  ctx.strokeStyle = look.night ? c.shade : c.wall;
  const down = ((stage.ground + stage.h * 0.05 - house.y) / u) * 1.05;
  const bend = (t: number) => -14 + Math.sin(t * 5) * (12 + t * 40);
  ctx.lineCap = 'butt';
  for (let i = 0; i < 60; i += 1) {
    const t = i / 60;
    ctx.lineWidth = 6 + t * 20;
    ctx.beginPath();
    ctx.moveTo(bend(t), 2 + t * down);
    ctx.lineTo(bend(t + 0.02), 2 + (t + 0.02) * down);
    ctx.stroke();
  }
  const quad = (points: number[], fill: string) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i]!, points[i + 1]!);
    ctx.closePath();
    ctx.fill();
  };
  // Side wall, front, chimney, roof.
  quad([6, -36, 38, -34, 38, 2, 6, 4], c.shade);
  quad([-30, -34, -12, -58, 6, -36, 6, 4, -30, 4], c.wall);
  quad([16, -70, 26, -70, 26, -48, 16, -48], c.shade);
  quad([14, -73, 28, -73, 28, -68, 14, -68], c.roofShade);
  quad([-12, -62, 24, -58, 44, -31, 9, -33], c.roof);
  quad([-12, -62, 9, -33, 5, -31, -12, -55, -31, -29, -36, -30], c.roofShade);
  for (let i = 0; i < 34; i += 1) {
    ctx.fillStyle = alpha(i % 2 ? c.roofShade : '#ffffff', i % 2 ? 0.35 : 0.08);
    const t = r();
    dab(ctx, -6 + t * 28 + r() * 16, -56 + t * 23, 3, 1, 0.1);
  }
  if (paint.snow) {
    ctx.fillStyle = paint.snow.light;
    ctx.beginPath();
    ctx.moveTo(-13, -66);
    ctx.quadraticCurveTo(8, -68, 25, -61);
    ctx.quadraticCurveTo(38, -46, 47, -30);
    ctx.quadraticCurveTo(40, -35, 34, -33);
    ctx.quadraticCurveTo(28, -40, 21, -37);
    ctx.quadraticCurveTo(14, -42, 8, -36);
    ctx.quadraticCurveTo(-2, -46, -12, -58);
    ctx.quadraticCurveTo(-24, -42, -37, -28);
    ctx.quadraticCurveTo(-30, -46, -13, -66);
    ctx.fill();
    ctx.fillRect(13, -77, 16, 5);
  }
  // Door, windows and their light.
  quad([-19, -18, -9, -18, -9, 4, -19, 4], c.roofShade);
  const lit = look.night || look.season === 'hiver' || look.season === 'automne';
  for (const [x, y, w, h] of [
    [-5, -22, 8, 9],
    [-17, -42, 9, 9],
    [16, -24, 11, 11],
  ] as const) {
    if (lit)
      glow(ctx, x + w / 2, y + h / 2, look.night ? 34 : 16, c.window, look.night ? 0.75 : 0.4);
    ctx.fillStyle = c.window;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = alpha(c.roofShade, 0.8);
    ctx.fillRect(x + w / 2 - 0.5, y, 1, h);
    ctx.fillRect(x, y + h / 2 - 0.5, w, 1);
  }
  // A hedge at its foot.
  const hedge: Shades = paint.forest;
  for (let i = 0; i < 46; i += 1) {
    ctx.fillStyle = pick(r, i < 26 ? hedge.dark : i < 40 ? hedge.mid : hedge.light);
    dab(ctx, (r() < 0.5 ? -46 : 30) + r() * 24, 2 - r() * 11, 3 + r() * 4, 2.5 + r() * 3, r() * 3);
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ the great tree */

interface Limb {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  cx: number;
  cy: number;
  w0: number;
  w1: number;
  depth: number;
}

export interface Tree {
  limbs: Limb[];
  /** The ends of the branches, where leaves grow, things hang and leaves let go. */
  tips: { x: number; y: number }[];
}

export function growTree(stage: Stage): Tree {
  const r = seeded(20261);
  const limbs: Limb[] = [];
  const tips: { x: number; y: number }[] = [];
  const { x, y, height } = stage.tree;
  const grow = (
    x0: number,
    y0: number,
    angle: number,
    length: number,
    w0: number,
    depth: number,
  ) => {
    const bend = spread(r) * 0.35;
    const x1 = x0 + Math.cos(angle) * length;
    const y1 = y0 + Math.sin(angle) * length;
    const w1 = w0 * (depth === 0 ? 0.62 : 0.68);
    limbs.push({
      x0,
      y0,
      x1,
      y1,
      cx: (x0 + x1) / 2 + Math.cos(angle + Math.PI / 2) * length * bend * 0.5,
      cy: (y0 + y1) / 2 + Math.sin(angle + Math.PI / 2) * length * bend * 0.5,
      w0,
      w1,
      depth,
    });
    if (depth >= 5) tips.push({ x: x1, y: y1 });
    if (depth >= 6) return;
    const children = depth === 0 ? 4 : r() < 0.35 ? 3 : 2;
    for (let i = 0; i < children; i += 1) {
      const side = (i / (children - 1)) * 2 - 1;
      const open = depth === 0 ? 0.95 : 0.46;
      // Branches reach out, then turn up towards the light.
      let next = angle + side * open + spread(r) * 0.2;
      next += Math.sin(-Math.PI / 2 - next) * (depth < 2 ? 0.06 : 0.12);
      next = Math.max(-Math.PI / 2 - 1.35, Math.min(-Math.PI / 2 + 1.35, next));
      grow(
        x1,
        y1,
        next,
        length * (depth === 0 ? 0.74 : 0.76 + r() * 0.12),
        w1 * (0.72 + r() * 0.24),
        depth + 1,
      );
    }
  };
  grow(x, y, -Math.PI / 2 - 0.06, height * 0.27, height * 0.062, 0);
  return { limbs, tips };
}

function wood(ctx: Ctx, tree: Tree, stage: Stage, paint: Paint, look: Look) {
  const { x, y, height } = stage.tree;
  const r = seeded(31);
  const trunk = tree.limbs[0]!;
  ctx.lineCap = 'round';
  // The roots.
  ctx.strokeStyle = paint.bark.dark;
  const foot = trunk.w0;
  for (const [dx, dy, width] of [
    [-1.5, 0.3, 0.34],
    [-1, 0.66, 0.4],
    [1.05, 0.68, 0.42],
    [1.45, 0.32, 0.36],
  ] as const) {
    ctx.lineWidth = foot * width;
    ctx.beginPath();
    ctx.moveTo(x + dx * foot * 0.17, y - height * 0.075);
    ctx.quadraticCurveTo(x + dx * foot * 0.22, y + foot * 0.12, x + dx * foot, y + dy * foot * 0.7);
    ctx.stroke();
  }
  for (const pass of ['dark', 'mid', 'light'] as const) {
    for (const limb of tree.limbs) {
      if (pass === 'light' && limb.depth > 5) continue;
      const width = pass === 'dark' ? 1 : pass === 'mid' ? 0.66 : 0.2;
      // The light comes from the left.
      const shift = pass === 'dark' ? 0 : pass === 'mid' ? -0.12 : -0.3;
      ctx.strokeStyle = paint.bark[pass];
      const steps = limb.depth < 3 ? 6 : 2;
      let px = limb.x0;
      let py = limb.y0;
      for (let i = 1; i <= steps; i += 1) {
        const t = i / steps;
        const a = (1 - t) ** 2;
        const b = 2 * t * (1 - t);
        const nx = a * limb.x0 + b * limb.cx + t * t * limb.x1;
        const ny = a * limb.y0 + b * limb.cy + t * t * limb.y1;
        const w = limb.w0 + (limb.w1 - limb.w0) * t;
        ctx.lineWidth = Math.max(0.7, w * width);
        ctx.beginPath();
        ctx.moveTo(px + w * shift, py);
        ctx.lineTo(nx + w * shift, ny);
        ctx.stroke();
        px = nx;
        py = ny;
      }
    }
  }
  // The bark's cracks.
  for (let i = 0; i < 240; i += 1) {
    const t = r();
    const w = trunk.w0 + (trunk.w1 - trunk.w0) * t;
    ctx.strokeStyle = alpha(r() < 0.6 ? paint.bark.dark : paint.bark.light, 0.5);
    ctx.lineWidth = 0.8 + r() * 1.4;
    const bx = trunk.x0 + (trunk.x1 - trunk.x0) * t + spread(r) * w * 0.32;
    const by = trunk.y0 + (trunk.y1 - trunk.y0) * t;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + spread(r) * 2, by - (6 + r() * 16) * stage.u);
    ctx.stroke();
  }
  if (paint.snow) {
    // Snow lies on whatever is not upright.
    for (const limb of tree.limbs) {
      const length = Math.hypot(limb.x1 - limb.x0, limb.y1 - limb.y0) || 1;
      const flat = Math.abs(limb.x1 - limb.x0) / length;
      if (limb.depth === 0 || flat < 0.34) continue;
      const lift = limb.w0 * 0.42;
      for (const [colour, down, width] of [
        [paint.snow.shade, 0.5, 0.75],
        [paint.snow.light, 0, 0.62],
      ] as const) {
        ctx.strokeStyle = alpha(colour, look.night ? 0.85 : 1);
        ctx.lineWidth = Math.max(1.2, limb.w0 * width * flat + 0.8);
        ctx.beginPath();
        ctx.moveTo(limb.x0, limb.y0 - lift + down);
        ctx.quadraticCurveTo(limb.cx, limb.cy - lift + down, limb.x1, limb.y1 - lift * 0.8 + down);
        ctx.stroke();
      }
    }
  }
}

function foliage(ctx: Ctx, tree: Tree, stage: Stage, leaves: Shades, look: Look) {
  const r = seeded(555);
  const size = stage.tree.height * 0.0145;
  const reach = stage.tree.height * 0.075;
  const blossom = look.season === 'printemps';
  // Leaves come in clumps: each in the shade below and in the light above, back to front.
  const clumps = tree.tips
    .map((tip) => ({ x: tip.x + spread(r) * 12, y: tip.y + spread(r) * 12, k: 0.7 + r() * 0.6 }))
    .sort((a, b) => a.y - b.y);
  for (const { x, y, k } of clumps) {
    for (const [shades, count, up, wide] of [
      [leaves.dark, 11, 0.42, 1],
      [leaves.mid, 11, 0, 0.92],
      [leaves.light, 6, -0.42, 0.66],
    ] as const) {
      for (let i = 0; i < count; i += 1) {
        const lx = x + (spread(r) * wide + up * 0.4) * reach * k;
        const ly = y + (spread(r) * 0.62 * wide + up) * reach * k;
        ctx.fillStyle = pick(r, shades);
        const s = size * (0.6 + r() * 0.7);
        if (blossom) dab(ctx, lx, ly, s * 0.75, s * 0.68, 0);
        else dab(ctx, lx, ly, s, s * 0.5, r() * Math.PI);
      }
    }
    if (blossom && r() < 0.8) {
      // The nearest blossoms, petal by petal.
      const fx = x + spread(r) * reach * 0.7;
      const fy = y + (spread(r) * 0.6 - 0.3) * reach;
      flower(
        ctx,
        fx,
        fy,
        size * (0.8 + r() * 0.5),
        pick(r, leaves.light),
        leaves.dark[0]!,
        r() * 2,
      );
    }
  }
}

function flower(
  ctx: Ctx,
  x: number,
  y: number,
  size: number,
  petal: string,
  heart: string,
  turn: number,
  petals = 5,
) {
  ctx.fillStyle = petal;
  for (let i = 0; i < petals; i += 1) {
    const a = turn + (i / petals) * Math.PI * 2;
    dab(
      ctx,
      x + Math.cos(a) * size * 0.6,
      y + Math.sin(a) * size * 0.6,
      size * 0.52,
      size * 0.36,
      a,
    );
  }
  ctx.fillStyle = heart;
  dab(ctx, x, y, size * 0.24, size * 0.24, 0);
}

/* ------------------------------------------------------------------ the ground in front */

export function groundRidge(stage: Stage): Ridge {
  const { w, h, u, ground } = stage;
  return (x) => {
    const side = Math.abs(x / w - 0.5) * 2;
    return ground + h * 0.035 * (1 - side) + Math.sin(x / (130 * u) + 1) * 5 * u;
  };
}

export function paintNear(ctx: Ctx, stage: Stage, look: Look, tree: Tree) {
  const paint = paintOf(look);
  const { w, h, u } = stage;
  const r = seeded(64);
  const ground = groundRidge(stage);
  under(ctx, ground, stage);
  ctx.fillStyle = vertical(ctx, stage.ground, h, [
    [0, paint.hills[2]![0]],
    [1, paint.hills[2]![1]],
  ]);
  ctx.fill();
  strokesOn(ctx, r, ground, stage, paint.grass, {
    count: Math.round(w * 1.6),
    depth: h * 0.13,
    size: (look.season === 'hiver' ? 13 : 12) * u,
    opacity: look.season === 'hiver' ? 0.45 : 0.75,
    upright: look.season !== 'hiver',
  });
  // The great tree's shadow, then the tree.
  ctx.save();
  ctx.fillStyle = `rgb(10 10 30 / ${look.night ? 0.35 : 0.16})`;
  dab(ctx, stage.tree.x + 40 * u, stage.tree.y + 14 * u, stage.tree.height * 0.3, 15 * u, 0);
  ctx.restore();
  wood(ctx, tree, stage, paint, look);
  if (paint.leaves) foliage(ctx, tree, stage, paint.leaves, look);
  if (look.night) {
    // Moonlight on the side of the crown that faces it.
    ctx.save();
    ctx.globalCompositeOperation = 'source-atop';
    const top = stage.tree.y - stage.tree.height;
    const rim = ctx.createLinearGradient(
      stage.tree.x - stage.tree.height * 0.5,
      top,
      stage.tree.x,
      stage.tree.y,
    );
    rim.addColorStop(0, alpha(paint.light.halo, 0.22));
    rim.addColorStop(0.6, alpha(paint.light.halo, 0));
    ctx.fillStyle = rim;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
  FLORA[look.season](ctx, stage, look, r, ground);
}

type Flora = (ctx: Ctx, stage: Stage, look: Look, r: Random, ground: Ridge) => void;

/** Colours by night: the same thing, sunk in the dark. */
function dusk(colour: string, look: Look, towards = '#0a1024', amount = 0.55): string {
  if (!look.night) return colour;
  const a = parseInt(colour.slice(1), 16);
  const b = parseInt(towards.slice(1), 16);
  const mix = (shift: number) =>
    Math.round(((a >> shift) & 255) * (1 - amount) + ((b >> shift) & 255) * amount);
  return `#${[16, 8, 0].map((s) => mix(s).toString(16).padStart(2, '0')).join('')}`;
}

/** Plants stand mostly at the sides, where the page leaves them in sight. */
function sides(r: Random, w: number): number {
  const t = r() ** 1.5 * 0.5;
  return (r() < 0.5 ? t : 1 - t) * w;
}

function blades(ctx: Ctx, r: Random, x: number, y: number, height: number, colour: string) {
  ctx.strokeStyle = colour;
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i += 1) {
    ctx.lineWidth = 1 + r() * 1.4;
    ctx.beginPath();
    ctx.moveTo(x + spread(r) * 5, y);
    ctx.quadraticCurveTo(
      x,
      y - height * 0.6,
      x + spread(r) * height * 0.5,
      y - height * (0.6 + r() * 0.5),
    );
    ctx.stroke();
  }
}

const FLORA: Record<Look['season'], Flora> = {
  printemps(ctx, { w, h, u }, look, r, ground) {
    for (let i = 0; i < w / (7 * u); i += 1) {
      const x = r() * w;
      blades(ctx, r, x, ground(x) + r() * h * 0.12, (12 + r() * 16) * u, dusk('#5fa043', look));
    }
    // Daisies in the grass, tulips in front.
    for (let i = 0; i < w / (16 * u); i += 1) {
      const x = r() * w;
      const y = ground(x) + (0.1 + r() * 0.9) * h * 0.11;
      flower(
        ctx,
        x,
        y,
        (3.4 + r() * 2.4) * u,
        dusk('#ffffff', look, '#5a4a8a'),
        dusk('#ffc83d', look),
        r(),
        8,
      );
    }
    const tulips = ['#f0466f', '#ff7a4d', '#ffc83d', '#fff0f5', '#b45ad0'];
    for (let i = 0; i < w / (26 * u); i += 1) {
      const x = sides(r, w);
      const y = ground(x) + (0.35 + r() * 0.75) * h * 0.13;
      const height = (30 + r() * 28) * u;
      const s = (7 + r() * 3.5) * u;
      ctx.strokeStyle = dusk('#3f8436', look);
      ctx.lineWidth = 2.2 * u;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 3 * u, y - height / 2, x, y - height);
      ctx.stroke();
      ctx.fillStyle = dusk('#58a146', look);
      dab(ctx, x + 5 * u, y - height * 0.32, height * 0.3, 2.8 * u, -1.1);
      dab(ctx, x - 5 * u, y - height * 0.26, height * 0.26, 2.6 * u, -2.1);
      const colour = dusk(pick(r, tulips), look, '#2a1846', 0.4);
      ctx.fillStyle = colour;
      dab(ctx, x - s * 0.42, y - height - s * 0.5, s * 0.55, s, -0.18);
      dab(ctx, x + s * 0.42, y - height - s * 0.5, s * 0.55, s, 0.18);
      ctx.fillStyle = alpha('#ffffff', look.night ? 0.1 : 0.28);
      dab(ctx, x - s * 0.1, y - height - s * 0.45, s * 0.42, s * 0.95, 0);
    }
  },

  ete(ctx, { w, h, u }, look, r, ground) {
    for (let i = 0; i < w / (5 * u); i += 1) {
      const x = r() * w;
      const tone = pick(r, ['#5a9e35', '#7fbf45', '#d9b84a']);
      blades(
        ctx,
        r,
        x,
        ground(x) + r() * h * 0.13,
        (18 + r() * 24) * u,
        dusk(tone, look, '#04100f', 0.68),
      );
    }
    // Poppies, lavender, then the sunflowers in front.
    for (let i = 0; i < w / (20 * u); i += 1) {
      const x = r() * w;
      const y = ground(x) + r() * h * 0.11;
      ctx.fillStyle = dusk('#e8402f', look, '#0a1620', 0.6);
      const s = (4.5 + r() * 3) * u;
      dab(ctx, x - s * 0.4, y, s * 0.8, s * 0.7, 0.3);
      dab(ctx, x + s * 0.4, y, s * 0.8, s * 0.7, -0.3);
      ctx.fillStyle = dusk('#2a1210', look);
      dab(ctx, x, y + s * 0.1, s * 0.22, s * 0.2, 0);
    }
    for (let i = 0; i < w / (30 * u); i += 1) {
      const x = sides(r, w);
      const y = ground(x) + (0.2 + r() * 0.8) * h * 0.13;
      for (let k = 0; k < 13; k += 1) {
        ctx.fillStyle = dusk(pick(r, ['#8a62d6', '#a57ee8', '#6f49bd']), look, '#0c1430', 0.5);
        dab(ctx, x + spread(r) * 2.4 * u, y - (16 + k * 1.9) * u, 2.1 * u, 1.7 * u, 0);
      }
    }
    for (let i = 0; i < w / (74 * u); i += 1) {
      const x = sides(r, w);
      const y = ground(x) + (0.6 + r() * 0.6) * h * 0.13;
      const height = (74 + r() * 50) * u;
      const s = (15 + r() * 6) * u;
      ctx.strokeStyle = dusk('#3f7a2c', look, '#04100f', 0.6);
      ctx.lineWidth = 3.6 * u;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 5 * u, y - height / 2, x, y - height);
      ctx.stroke();
      ctx.fillStyle = dusk('#4f9a36', look, '#04100f', 0.6);
      dab(ctx, x + 12 * u, y - height * 0.45, 13 * u, 6 * u, -0.5);
      dab(ctx, x - 11 * u, y - height * 0.6, 12 * u, 5.5 * u, 0.5);
      for (const [petals, size, colour, turn] of [
        [16, s, '#f0a018', 0],
        [16, s * 0.86, '#ffcf33', 0.2],
      ] as const) {
        ctx.fillStyle = dusk(colour, look, '#0a1c1c', 0.52);
        for (let k = 0; k < petals; k += 1) {
          const a = turn + (k / petals) * Math.PI * 2;
          dab(
            ctx,
            x + Math.cos(a) * size * 0.72,
            y - height + Math.sin(a) * size * 0.72,
            size * 0.42,
            size * 0.15,
            a,
          );
        }
      }
      ctx.fillStyle = dusk('#5a3114', look);
      dab(ctx, x, y - height, s * 0.46, s * 0.46, 0);
      for (let k = 0; k < 16; k += 1) {
        ctx.fillStyle = dusk(k % 2 ? '#8a5524' : '#3a1d0c', look);
        dab(ctx, x + spread(r) * s * 0.26, y - height + spread(r) * s * 0.26, u, u, 0);
      }
    }
  },

  automne(ctx, stage, look, r, ground) {
    const { w, h, u } = stage;
    for (let i = 0; i < w / (9 * u); i += 1) {
      const x = r() * w;
      const tone = pick(r, ['#a8752e', '#c99a45', '#7d5a26']);
      blades(
        ctx,
        r,
        x,
        ground(x) + r() * h * 0.13,
        (13 + r() * 18) * u,
        dusk(tone, look, '#0d0606', 0.62),
      );
    }
    // A carpet of leaves, thicker under the tree.
    const leaves = paintOf(look).leaves!;
    const carpet = [...leaves.mid, ...leaves.light, ...leaves.dark];
    for (let i = 0; i < w * 0.9; i += 1) {
      const near = r() < 0.5;
      const x = near ? stage.tree.x + spread(r) * stage.tree.height * 0.34 : r() * w;
      const s = (3 + r() * 4.5) * u;
      ctx.fillStyle = alpha(pick(r, carpet), 0.92);
      dab(ctx, x, ground(x) + 5 * u + r() * h * 0.125, s, s * 0.5, r() * 3);
    }
    // Mushrooms.
    for (let i = 0; i < Math.max(4, w / (130 * u)); i += 1) {
      const x = sides(r, w);
      const y = ground(x) + (0.35 + r() * 0.6) * h * 0.12;
      const s = (9 + r() * 7) * u;
      ctx.fillStyle = dusk('#f3e3c8', look, '#1a0c0a', 0.5);
      dab(ctx, x, y - s * 0.4, s * 0.28, s * 0.62, 0);
      ctx.fillStyle = dusk('#c2391f', look, '#1a0c0a', 0.45);
      ctx.beginPath();
      ctx.ellipse(x, y - s * 0.85, s, s * 0.72, 0, Math.PI, 0);
      ctx.quadraticCurveTo(x, y - s * 0.62, x - s, y - s * 0.85);
      ctx.fill();
      ctx.fillStyle = dusk('#fff3e0', look, '#1a0c0a', 0.4);
      for (const [dx, dy, k] of [
        [-0.45, -1.1, 0.14],
        [0.1, -1.32, 0.17],
        [0.5, -1.05, 0.12],
      ] as const) {
        dab(ctx, x + dx * s, y + dy * s, k * s, k * s * 0.8, 0);
      }
    }
    // Pumpkins; carved and lit once the night has come.
    for (const [at, size] of [
      [0.035, 27],
      [0.082, 18],
      [0.915, 22],
      [0.965, 31],
    ] as const) {
      pumpkin(ctx, at * w, ground(at * w) + h * 0.075, size * u, look);
    }
  },

  hiver(ctx, stage, look, r, ground) {
    const { w, h, u } = stage;
    const { light, shade } = paintOf(look).snow!;
    for (let i = 0; i < 26; i += 1) {
      const x = r() * w;
      const y = ground(x) + (0.15 + r() * 0.85) * h * 0.13;
      const length = (70 + r() * 170) * u;
      ctx.fillStyle = alpha(shade, look.night ? 0.3 : 0.4);
      dab(ctx, x, y + 6 * u, length, 9 * u, 0);
      ctx.fillStyle = alpha(light, look.night ? 0.3 : 0.9);
      dab(ctx, x - 8 * u, y, length * 0.94, 8 * u, 0);
    }
    // Dry stems with a hat of snow, and holly.
    for (let i = 0; i < w / (52 * u); i += 1) {
      const x = sides(r, w);
      const y = ground(x) + (0.2 + r() * 0.8) * h * 0.12;
      blades(ctx, r, x, y, (16 + r() * 22) * u, dusk('#8a7a6b', look, '#0c1a2e', 0.6));
    }
    for (let i = 0; i < Math.max(4, w / (170 * u)); i += 1) {
      const x = sides(r, w);
      const y = ground(x) + (0.3 + r() * 0.7) * h * 0.11;
      for (let k = 0; k < 30; k += 1) {
        ctx.fillStyle = dusk(pick(r, ['#1f5a3c', '#2c7a50', '#17452f']), look, '#071526', 0.5);
        dab(
          ctx,
          x + spread(r) * 17 * u,
          y - 10 * u + spread(r) * 11 * u,
          5.5 * u,
          2.6 * u,
          r() * 3,
        );
      }
      for (let k = 0; k < 8; k += 1) {
        ctx.fillStyle = dusk('#d3203a', look, '#1a0a1e', 0.3);
        dab(ctx, x + spread(r) * 12 * u, y - 11 * u + spread(r) * 8 * u, 2.3 * u, 2.3 * u, 0);
      }
      ctx.fillStyle = alpha(light, 0.95);
      dab(ctx, x - 2 * u, y - 21 * u, 14 * u, 4 * u, 0);
    }
    const at = stage.house.x * 1.2 + 34 * u;
    snowman(ctx, at, ground(at) + h * 0.07, u, look);
  },
};

function pumpkin(ctx: Ctx, x: number, y: number, s: number, look: Look) {
  if (look.night) glow(ctx, x, y - s * 0.5, s * 4.2, '#ff9a2e', 0.42);
  ctx.fillStyle = `rgb(20 5 0 / 0.3)`;
  dab(ctx, x + s * 0.15, y + s * 0.18, s * 1.15, s * 0.2, 0);
  for (const [dx, width, day, night] of [
    [-0.62, 0.46, '#c4560f', '#7a2f0c'],
    [0.62, 0.46, '#b84d0c', '#6b270a'],
    [-0.32, 0.5, '#e2701a', '#a84510'],
    [0.32, 0.5, '#d86414', '#9a3d0e'],
    [0, 0.42, '#f58a2a', '#c95a16'],
  ] as const) {
    ctx.fillStyle = look.night ? night : day;
    dab(ctx, x + dx * s, y - s * 0.48, width * s, s * 0.68, 0);
  }
  ctx.strokeStyle = look.night ? '#2f3a17' : '#5a7a2a';
  ctx.lineWidth = s * 0.18;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y - s * 1.08);
  ctx.quadraticCurveTo(x + s * 0.03, y - s * 1.35, x + s * 0.25, y - s * 1.42);
  ctx.stroke();
  if (!look.night) return;
  ctx.fillStyle = '#ffe27a';
  const cut = (points: number[]) => {
    ctx.beginPath();
    for (let i = 0; i < points.length; i += 2)
      ctx.lineTo(x + points[i]! * s, y + points[i + 1]! * s);
    ctx.closePath();
    ctx.fill();
  };
  cut([-0.5, -0.55, -0.28, -0.86, -0.12, -0.55]);
  cut([0.5, -0.55, 0.28, -0.86, 0.12, -0.55]);
  // A grin with a missing tooth: this one laughs at bad jokes.
  cut([
    -0.6, -0.36, -0.3, -0.24, -0.2, -0.32, -0.08, -0.22, 0.16, -0.22, 0.22, -0.32, 0.6, -0.36, 0.3,
    0, -0.3, 0,
  ]);
}

function snowman(ctx: Ctx, x: number, y: number, u: number, look: Look) {
  const { light, shade } = paintOf(look).snow!;
  const ball = (cy: number, radius: number) => {
    const body = ctx.createRadialGradient(
      x - radius * 0.35,
      cy - radius * 0.35,
      0,
      x,
      cy,
      radius * 1.1,
    );
    body.addColorStop(0, light);
    body.addColorStop(1, shade);
    ctx.fillStyle = body;
    dab(ctx, x, cy, radius, radius * 0.94, 0);
  };
  ctx.fillStyle = alpha(shade, 0.6);
  dab(ctx, x + 6 * u, y + 2 * u, 36 * u, 7 * u, 0);
  ctx.strokeStyle = dusk('#5a4030', look);
  ctx.lineWidth = 2.6 * u;
  ctx.lineCap = 'round';
  ctx.beginPath();
  // Arms up: he has just been told a good one.
  ctx.moveTo(x - 15 * u, y - 46 * u);
  ctx.lineTo(x - 38 * u, y - 66 * u);
  ctx.moveTo(x - 31 * u, y - 60 * u);
  ctx.lineTo(x - 33 * u, y - 71 * u);
  ctx.moveTo(x + 15 * u, y - 46 * u);
  ctx.lineTo(x + 38 * u, y - 62 * u);
  ctx.moveTo(x + 31 * u, y - 57 * u);
  ctx.lineTo(x + 35 * u, y - 69 * u);
  ctx.stroke();
  ball(y - 20 * u, 26 * u);
  ball(y - 50 * u, 19 * u);
  ball(y - 76 * u, 14.5 * u);
  ctx.fillStyle = dusk('#c8263c', look, '#1a0a1e', 0.3);
  ctx.beginPath();
  ctx.ellipse(x, y - 64 * u, 14 * u, 5 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x + 5 * u, y - 64 * u, 7 * u, 23 * u);
  ctx.fillStyle = look.night ? '#0c1524' : '#2b2f3d';
  dab(ctx, x - 5 * u, y - 79 * u, 1.9 * u, 2.2 * u, 0);
  dab(ctx, x + 5 * u, y - 79 * u, 1.9 * u, 2.2 * u, 0);
  dab(ctx, x, y - 48 * u, 1.9 * u, 1.9 * u, 0);
  dab(ctx, x, y - 40 * u, 1.9 * u, 1.9 * u, 0);
  dab(ctx, x, y - 90 * u, 17 * u, 3 * u, 0);
  ctx.fillRect(x - 10.5 * u, y - 108 * u, 21 * u, 18 * u);
  ctx.fillStyle = dusk('#c8263c', look, '#1a0a1e', 0.3);
  ctx.fillRect(x - 10.5 * u, y - 95 * u, 21 * u, 4 * u);
  ctx.strokeStyle = look.night ? '#0c1524' : '#2b2f3d';
  ctx.lineWidth = 1.4 * u;
  ctx.beginPath();
  ctx.arc(x, y - 75 * u, 6.5 * u, 0.5, Math.PI - 0.5);
  ctx.stroke();
  ctx.fillStyle = dusk('#f08024', look, '#1a0a1e', 0.2);
  ctx.beginPath();
  ctx.moveTo(x, y - 77.5 * u);
  ctx.lineTo(x + 13 * u, y - 73.5 * u);
  ctx.lineTo(x, y - 73.5 * u);
  ctx.fill();
}

/** The three layers, as a painter gives them. */
const LAYERS = ['sky', 'far', 'near'] as const;

function paintLayer(ctx: Ctx, layer: (typeof LAYERS)[number], stage: Stage, look: Look) {
  if (layer === 'sky') paintSky(ctx, stage, look);
  else if (layer === 'far') paintFar(ctx, stage, look);
  else paintNear(ctx, stage, look, growTree(stage));
}

export interface Painting {
  look: Look;
  w: number;
  h: number;
  scale: number;
  /** All the layers on one sheet. */
  flat: boolean;
}

/** The layers, back to front, each on its own canvas. */
export function paintSheets<Canvas extends HTMLCanvasElement | OffscreenCanvas>(
  { look, w, h, scale, flat }: Painting,
  create: (width: number, height: number) => Canvas,
): Canvas[] {
  const stage = stageOf(w, h);
  const sheet = () => {
    const canvas = create(Math.ceil(w * scale), Math.ceil(h * scale));
    // Drawn by the processor: far quicker than the graphics card for small strokes.
    return { canvas, ctx: canvas.getContext('2d', { willReadFrequently: true }) as Ctx };
  };
  const layers = LAYERS.map((layer) => {
    const { canvas, ctx } = sheet();
    ctx.scale(scale, scale);
    paintLayer(ctx, layer, stage, look);
    return canvas;
  });
  if (!flat) return layers;
  const { canvas, ctx } = sheet();
  for (const layer of layers) ctx.drawImage(layer, 0, 0);
  return [canvas];
}
