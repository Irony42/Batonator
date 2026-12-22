import { alpha, chimneyOf, groundRidge, lightOf, type Stage, type Tree } from './landscape';
import { paintOf, type Look } from './looks';
import { glowSprite, type Sprite } from './sprites';

// The living parts of the valley: behind the mountains (northern lights, clouds, birds, shooting
// stars, the rainbow after a shower) and in front (lake, smoke, lanterns, the swing, pumpkins).

type Ctx = CanvasRenderingContext2D;

const TAU = Math.PI * 2;

interface Flight {
  start: number;
  y: number;
  toRight: boolean;
}

export class Heavens {
  private readonly clouds: {
    image: HTMLCanvasElement;
    x: number;
    y: number;
    w: number;
    speed: number;
  }[] = [];
  private readonly twinkles: { x: number; y: number; r: number; p: number }[] = [];
  private stars: { x: number; y: number; vx: number; vy: number; age: number; life: number }[] = [];
  private nextStar = 5;
  private flight: Flight | null = null;
  private nextFlight = 4;
  private readonly aurora: Aurora | null;
  private readonly rays: boolean;

  private readonly look: Look;
  private readonly stage: Stage;

  constructor(look: Look, stage: Stage) {
    this.look = look;
    this.stage = stage;
    const paint = paintOf(look);
    const { w, horizon, u } = stage;
    if (paint.cloud) {
      const count = Math.max(3, Math.round(w / 330));
      for (let i = 0; i < count; i += 1) {
        const width = (190 + Math.random() * 230) * u;
        this.clouds.push({
          image: cloud(paint.cloud.light, paint.cloud.shade),
          x: ((i + Math.random() * 0.6) / count) * w * 1.2 - width / 2,
          y: horizon * (0.02 + Math.random() * 0.5),
          w: width,
          speed: 3 + Math.random() * 6,
        });
      }
    }
    if (look.night) {
      for (let i = 0; i < 34; i += 1) {
        this.twinkles.push({
          x: Math.random() * w,
          y: Math.random() ** 1.3 * horizon * 0.8,
          r: 0.9 + Math.random() * 1.5,
          p: Math.random() * TAU,
        });
      }
    }
    this.aurora = look.season === 'hiver' && look.night ? new Aurora() : null;
    this.rays = !look.night && (look.season === 'automne' || look.season === 'ete');
  }

  /** The opening: a volley of shooting stars by night, the birds by day. */
  open() {
    if (this.look.night) {
      const count = this.look.season === 'ete' ? 9 : 3;
      for (let i = 0; i < count; i += 1) this.shoot(-i * 0.24);
    }
    this.nextFlight = 0.6;
  }

  private shoot(age = 0) {
    const { w, horizon } = this.stage;
    const speed = 620 + Math.random() * 420;
    const angle = Math.PI * (0.76 + Math.random() * 0.08);
    this.stars.push({
      x: w * (0.25 + Math.random() * 0.8),
      y: horizon * Math.random() * 0.35,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      age,
      life: 0.7 + Math.random() * 0.5,
    });
  }

  draw(ctx: Ctx, t: number, dt: number) {
    const { look, stage } = this;
    const { w, horizon, u } = stage;
    const paint = paintOf(look);
    const light = lightOf(stage, paint);

    this.aurora?.draw(ctx, t, stage);

    if (this.rays) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.translate(light.x, light.y);
      for (let i = 0; i < 9; i += 1) {
        const a = (i / 9) * TAU + t * 0.018;
        const length = Math.max(w, stage.h) * 0.85;
        const half = 0.07 + 0.035 * Math.sin(t * 0.4 + i * 2.1);
        const beam = ctx.createRadialGradient(0, 0, light.r, 0, 0, length);
        beam.addColorStop(0, alpha(paint.light.halo, 0.34 + 0.1 * Math.sin(t * 0.6 + i)));
        beam.addColorStop(1, alpha(paint.light.halo, 0));
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, length, a - half, a + half);
        ctx.fill();
      }
      ctx.restore();
    }

    for (const star of this.twinkles) {
      const shine = 0.5 + 0.5 * Math.sin(t * (1 + star.r) + star.p);
      ctx.globalAlpha = 0.2 + shine * 0.8;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r * (0.7 + shine * 0.4), 0, TAU);
      ctx.fill();
      if (shine > 0.86) {
        const arm = star.r * 7 * (shine - 0.8) * 5;
        ctx.globalAlpha = (shine - 0.86) * 5;
        ctx.fillRect(star.x - arm, star.y - 0.35, arm * 2, 0.7);
        ctx.fillRect(star.x - 0.35, star.y - arm, 0.7, arm * 2);
      }
    }
    ctx.globalAlpha = 1;

    if (look.night) {
      this.nextStar -= dt;
      if (this.nextStar < 0) {
        this.nextStar = (look.season === 'ete' ? 4 : 13) + Math.random() * 9;
        this.shoot();
      }
      this.stars = this.stars.filter((star) => {
        star.age += dt;
        if (star.age < 0) return true;
        star.x += star.vx * dt;
        star.y += star.vy * dt;
        const life = 1 - star.age / star.life;
        if (life <= 0) return false;
        const tail = ctx.createLinearGradient(
          star.x,
          star.y,
          star.x - star.vx * 0.22,
          star.y - star.vy * 0.22,
        );
        tail.addColorStop(0, `rgb(255 255 255 / ${Math.min(1, life * 1.6)})`);
        tail.addColorStop(1, 'rgb(255 255 255 / 0)');
        ctx.strokeStyle = tail;
        ctx.lineCap = 'round';
        ctx.lineWidth = 2.2 * u;
        ctx.beginPath();
        ctx.moveTo(star.x, star.y);
        ctx.lineTo(star.x - star.vx * 0.22, star.y - star.vy * 0.22);
        ctx.stroke();
        return true;
      });
    }

    if (look.season === 'printemps' && !look.night) this.rainbow(ctx, t);

    for (const c of this.clouds) {
      c.x += c.speed * dt;
      if (c.x > w + 40) c.x = -c.w - 40;
      ctx.globalAlpha = 0.92;
      ctx.drawImage(c.image, c.x, c.y, c.w, c.w * 0.45);
    }
    ctx.globalAlpha = 1;
    if (!look.night || look.season === 'automne') this.birds(ctx, t, dt, horizon);
  }

  /** Every minute or so in spring, a rainbow comes and goes over the mountains. */
  private rainbow(ctx: Ctx, t: number) {
    const strength = Math.max(0, Math.sin(t * 0.1 + 0.9)) ** 2 * 0.5;
    if (strength < 0.01) return;
    const { w, horizon, u } = this.stage;
    const r = Math.min(w * 0.36, horizon * 0.86);
    const band = 34 * u;
    const bow = ctx.createRadialGradient(
      w * 0.46,
      horizon * 1.08,
      r - band,
      w * 0.46,
      horizon * 1.08,
      r + band,
    );
    ['#b18cff', '#6fb4ff', '#74e0a0', '#fff08a', '#ffb56b', '#ff7a8a'].forEach((colour, i) =>
      bow.addColorStop(0.2 + i * 0.12, alpha(colour, 0.75)),
    );
    bow.addColorStop(0, alpha('#b18cff', 0));
    bow.addColorStop(1, alpha('#ff7a8a', 0));
    ctx.globalAlpha = strength;
    ctx.fillStyle = bow;
    ctx.fillRect(0, 0, w, horizon * 1.1);
    ctx.globalAlpha = 1;
  }

  /** Swallows in spring, gulls in summer, wild geese in a V in autumn (bats by night). */
  private birds(ctx: Ctx, t: number, dt: number, horizon: number) {
    const { look, stage } = this;
    if (look.season === 'hiver') return;
    this.nextFlight -= dt;
    if (!this.flight && this.nextFlight < 0) {
      this.flight = {
        start: t,
        y: horizon * (0.14 + Math.random() * 0.3),
        toRight: Math.random() < 0.6,
      };
    }
    if (!this.flight) return;
    const geese = look.season === 'automne' && !look.night;
    const speed = geese ? 62 : look.season === 'ete' ? 74 : 150;
    const count = geese ? 11 : look.night ? 7 : 5;
    const { w, u } = stage;
    const travelled = (t - this.flight.start) * speed - 80;
    if (travelled > w + 620 * u) {
      this.flight = null;
      this.nextFlight = 14 + Math.random() * 18;
      return;
    }
    ctx.strokeStyle = look.night
      ? '#12070c'
      : geese
        ? '#5a3420'
        : look.season === 'ete'
          ? '#ffffff'
          : '#2c3a5e';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < count; i += 1) {
      const rank = Math.ceil(i / 2);
      const side = i % 2 ? 1 : -1;
      const loose = geese ? 3 : 46;
      const back = (geese ? rank * 27 : i * 58) * u + Math.sin(t * 1.3 + i * 2) * loose * 0.4;
      const along = travelled - back;
      const x = this.flight.toRight ? along : w - along;
      const y =
        this.flight.y +
        (geese ? rank * side * 13 * u : Math.sin(i * 3.7) * 34 * u) +
        Math.sin(t * (geese ? 0.9 : 1.9) + i) * loose * 0.45;
      const flap = Math.sin(t * (look.night ? 17 : geese ? 7 : 11) + i * 1.4);
      const s = (geese ? 9 : look.season === 'ete' ? 10 : 8) * u;
      ctx.lineWidth = (geese ? 2.3 : 1.9) * u;
      ctx.beginPath();
      ctx.moveTo(x - s, y - flap * s * 0.7);
      ctx.quadraticCurveTo(x - s * 0.4, y - s * 0.35 - flap * s * 0.2, x, y);
      ctx.quadraticCurveTo(x + s * 0.4, y - s * 0.35 - flap * s * 0.2, x + s, y - flap * s * 0.7);
      ctx.stroke();
    }
  }
}

/** Curtains of light, drawn small then stretched: soft for free. */
class Aurora {
  private readonly small = document.createElement('canvas');
  private readonly ctx: Ctx;
  private readonly strips: HTMLCanvasElement[];
  private last = -Infinity;

  constructor() {
    this.small.width = 220;
    this.small.height = 90;
    // On the processor: hundreds of tiny strips, few pixels.
    this.ctx = this.small.getContext('2d', { willReadFrequently: true })!;
    this.strips = [
      ['#b7ffd9', '#3dffa8', '#7a5cff'],
      ['#d0fff0', '#35e6c2', '#4a7dff'],
      ['#ffe0f4', '#5affb0', '#d45cff'],
    ].map(([foot, body, top]) => {
      const strip = document.createElement('canvas');
      strip.width = 1;
      strip.height = 64;
      const ctx = strip.getContext('2d')!;
      const fill = ctx.createLinearGradient(0, 64, 0, 0);
      fill.addColorStop(0, alpha(foot!, 0));
      fill.addColorStop(0.07, alpha(foot!, 0.95));
      fill.addColorStop(0.3, alpha(body!, 0.6));
      fill.addColorStop(0.68, alpha(top!, 0.26));
      fill.addColorStop(1, alpha(top!, 0));
      ctx.fillStyle = fill;
      ctx.fillRect(0, 0, 1, 64);
      return strip;
    });
  }

  draw(target: Ctx, t: number, { w, horizon }: Stage) {
    const { small } = this;
    // It moves slowly: fifteen pictures a second are plenty.
    if (t - this.last > 0.066) {
      this.last = t;
      this.weave(t);
    }
    target.save();
    target.globalCompositeOperation = 'screen';
    target.imageSmoothingQuality = 'high';
    target.globalAlpha = 0.9;
    target.drawImage(small, -w * 0.05, -horizon * 0.06, w * 1.1, horizon * 1.05);
    target.restore();
  }

  private weave(t: number) {
    const { ctx, small } = this;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, small.width, small.height);
    ctx.globalCompositeOperation = 'lighter';
    this.strips.forEach((strip, k) => {
      const s = t * (0.11 + k * 0.03) + k * 40;
      for (let i = 0; i < small.width; i += 1) {
        const p = i / small.width;
        const fold = p * 7 + k * 2.1 + Math.sin(p * 4.3 + s * 1.3) * 1.2;
        const foot = 60 - k * 9 + Math.sin(fold + s) * 12 + Math.sin(fold * 2.3 - s * 1.7) * 5;
        const tall = 40 + Math.sin(fold * 1.7 + s * 2.1) * 13 + Math.sin(p * 61 + s * 6) * 4;
        const bright =
          (0.5 + 0.5 * Math.sin(fold * 1.4 - s * 1.2)) *
          (0.62 + 0.38 * Math.sin(p * 83 + Math.sin(s * 3 + p * 20) * 3)) *
          Math.sin(Math.min(1, p * 5) * Math.min(1, (1 - p) * 5) * (Math.PI / 2));
        ctx.globalAlpha = Math.max(0, bright) * 0.85;
        ctx.drawImage(strip, i, foot - tall, 1, tall);
      }
    });
  }
}

function cloud(light: string, shade: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 420;
  canvas.height = 190;
  const ctx = canvas.getContext('2d')!;
  const puffs = Array.from({ length: 20 }, () => {
    const p = Math.random() * 2 - 1;
    const r = (0.35 + 0.65 * (1 - p * p)) * (30 + Math.random() * 26);
    return { x: 210 + p * 150, y: 128 - r * 0.7 - Math.random() * 18 * (1 - p * p), r };
  });
  for (const [colour, dy, k, opacity] of [
    [shade, 9, 1.02, 0.9],
    [light, -2, 0.94, 0.95],
    ['#ffffff', -9, 0.66, 0.8],
  ] as const) {
    for (const puff of puffs) {
      const fill = ctx.createRadialGradient(
        puff.x,
        puff.y + dy,
        0,
        puff.x,
        puff.y + dy,
        puff.r * k,
      );
      fill.addColorStop(0, alpha(colour, opacity));
      fill.addColorStop(0.72, alpha(colour, opacity * 0.85));
      fill.addColorStop(1, alpha(colour, 0));
      ctx.fillStyle = fill;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  }
  return canvas;
}

/* ------------------------------------------------------------------ in front of the hills */

interface Lantern {
  x: number;
  y: number;
  rope: number;
  size: number;
  phase: number;
  colour: string;
}

export class Valley {
  private readonly sparkles: { x: number; y: number; w: number; p: number; s: number }[] = [];
  private readonly puffs: { age: number; drift: number }[] = [];
  private readonly smoke: Sprite;
  private readonly warm = glowSprite('#ffe9b0', '#ff9a3a', 0.05);
  private readonly lanterns: Lantern[] = [];
  private readonly swing: { x: number; y: number } | null = null;

  private readonly look: Look;
  private readonly stage: Stage;

  constructor(look: Look, stage: Stage, tree: Tree) {
    this.look = look;
    this.stage = stage;
    const paint = paintOf(look);
    const { lake, u } = stage;
    const light = lightOf(stage, paint);
    const frozen = look.season === 'hiver';
    for (let i = 0; i < (frozen ? 26 : 84); i += 1) {
      const y = lake.y + (Math.random() * 1.7 - 0.85) * lake.ry;
      const half = lake.rx * Math.sqrt(1 - ((y - lake.y) / lake.ry) ** 2) * 0.88;
      // Most of them under the sun or the moon: its path on the water.
      const path = Math.random() < 0.55;
      const at = path
        ? Math.max(lake.x - half, Math.min(lake.x + half, light.x + (Math.random() - 0.5) * 90 * u))
        : lake.x + (Math.random() * 2 - 1) * half;
      this.sparkles.push({
        x: at,
        y,
        w: (3 + Math.random() * 13) * u,
        p: Math.random() * TAU,
        s: 1.2 + Math.random() * 3,
      });
    }
    if (look.night || look.season === 'hiver' || look.season === 'automne') {
      for (let i = 0; i < 13; i += 1) this.puffs.push({ age: i / 13, drift: Math.random() });
    }
    this.smoke = glowSprite(
      look.night ? paint.haze : '#ffffff',
      look.night ? paint.haze : '#e6e2e0',
      0.2,
    );
    if (look.season === 'printemps' && look.night) {
      // Under the crown, as far apart as they can be.
      const low = [...tree.tips].filter((tip) => tip.x > 10 && tip.x < stage.w - 10);
      low.sort((a, b) => b.y - a.y);
      for (const tip of low) {
        if (this.lanterns.length >= 11) break;
        if (this.lanterns.some((l) => Math.abs(l.x - tip.x) < 52 * u)) continue;
        this.lanterns.push({
          x: tip.x,
          y: tip.y,
          rope: (20 + Math.random() * 64) * u,
          size: (13 + Math.random() * 7) * u,
          phase: Math.random() * TAU,
          colour: ['#ff7a5c', '#ffb454', '#ff8fb0'][this.lanterns.length % 3]!,
        });
      }
    }
    if (look.season === 'ete' && !look.night) {
      const limb = tree.limbs.filter((l) => l.depth === 1).sort((a, b) => a.x1 - b.x1)[0];
      if (limb)
        this.swing = {
          x: limb.x0 + (limb.x1 - limb.x0) * 0.8,
          y: limb.y0 + (limb.y1 - limb.y0) * 0.8,
        };
    }
  }

  draw(ctx: Ctx, t: number, dt: number, wind: number) {
    const { look, stage } = this;
    const paint = paintOf(look);
    const { u } = stage;
    ctx.fillStyle = paint.glitter;
    for (const sparkle of this.sparkles) {
      const shine = Math.max(0, Math.sin(t * sparkle.s + sparkle.p)) ** 3;
      if (shine < 0.05) continue;
      ctx.globalAlpha = shine * (look.night ? 0.75 : 0.95);
      const half = sparkle.w * (0.4 + shine * 0.6);
      ctx.beginPath();
      ctx.ellipse(sparkle.x, sparkle.y, half, 0.9 * u, 0, 0, TAU);
      ctx.fill();
    }
    const chimney = chimneyOf(stage);
    for (const puff of this.puffs) {
      puff.age += dt * 0.085;
      if (puff.age > 1) puff.age -= 1;
      const a = puff.age;
      const size = (4 + a * 27) * u;
      const lean = a * a * (44 + wind * 0.6) * u + Math.sin(a * 9 + puff.drift * 6) * 5 * u * a;
      ctx.globalAlpha =
        Math.sin(Math.min(1, a * 6) * (Math.PI / 2)) * (1 - a) * (look.night ? 0.42 : 0.7);
      ctx.drawImage(
        this.smoke,
        chimney.x + lean - size,
        chimney.y - a * 118 * u - size,
        size * 2,
        size * 2,
      );
    }
    ctx.globalAlpha = 1;
    if (look.season === 'automne' && look.night) this.candles(ctx, t);
    for (const lantern of this.lanterns) this.lantern(ctx, lantern, t, wind);
    if (this.swing) this.drawSwing(ctx, this.swing, t, wind);
  }

  /** The pumpkins' candles. */
  private candles(ctx: Ctx, t: number) {
    const { stage } = this;
    const ground = groundRidge(stage);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    [0.035, 0.082, 0.915, 0.965].forEach((at, i) => {
      const flame = 0.5 + 0.2 * Math.sin(t * 9 + i * 5) + 0.16 * Math.sin(t * 23 + i * 2);
      const r = (64 + flame * 26) * stage.u;
      ctx.globalAlpha = flame * 0.6;
      ctx.drawImage(
        this.warm,
        at * stage.w - r,
        ground(at * stage.w) + stage.h * 0.075 - 12 * stage.u - r,
        r * 2,
        r * 2,
      );
    });
    ctx.restore();
  }

  private lantern(ctx: Ctx, l: Lantern, t: number, wind: number) {
    const swing = Math.sin(t * 1.1 + l.phase) * 0.07 - wind * 0.0009;
    const { size: s, rope } = l;
    ctx.save();
    ctx.translate(l.x, l.y);
    ctx.rotate(swing);
    ctx.strokeStyle = '#1a1026';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, rope);
    ctx.stroke();
    ctx.translate(0, rope + s);
    const pulse = 0.8 + 0.2 * Math.sin(t * 2.3 + l.phase * 3);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.42 * pulse;
    ctx.drawImage(this.warm, -s * 5, -s * 5, s * 10, s * 10);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    const paper = ctx.createRadialGradient(0, s * 0.15, 0, 0, 0, s * 1.15);
    paper.addColorStop(0, '#fff3cf');
    paper.addColorStop(0.45, l.colour);
    paper.addColorStop(1, '#8a2f4a');
    ctx.fillStyle = paper;
    ctx.beginPath();
    ctx.ellipse(0, 0, s, s * 0.86, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgb(110 30 50 / 0.45)';
    ctx.beginPath();
    for (const rib of [0.35, 0.72]) {
      ctx.moveTo(0, -s * 0.86);
      ctx.ellipse(0, 0, s * rib, s * 0.86, 0, -Math.PI / 2, TAU - Math.PI / 2);
    }
    ctx.stroke();
    ctx.fillStyle = '#2a1626';
    ctx.fillRect(-s * 0.36, -s * 0.98, s * 0.72, s * 0.18);
    ctx.fillRect(-s * 0.36, s * 0.8, s * 0.72, s * 0.18);
    ctx.fillStyle = l.colour;
    ctx.fillRect(-0.8, s * 0.98, 1.6, s * 0.7);
    ctx.restore();
  }

  /** The swing under the great tree: somebody has just jumped off. */
  private drawSwing(ctx: Ctx, at: { x: number; y: number }, t: number, wind: number) {
    const { stage } = this;
    const { u } = stage;
    const rope = Math.max(60 * u, stage.ground - at.y - 26 * u);
    ctx.save();
    ctx.translate(at.x, at.y);
    ctx.rotate(Math.sin(t * 1.25) * 0.13 - wind * 0.0004);
    ctx.strokeStyle = '#c9a56a';
    ctx.lineWidth = 2 * u;
    ctx.beginPath();
    ctx.moveTo(-15 * u, 0);
    ctx.lineTo(-15 * u, rope);
    ctx.moveTo(15 * u, 0);
    ctx.lineTo(15 * u, rope);
    ctx.stroke();
    ctx.fillStyle = '#8a4a26';
    ctx.fillRect(-23 * u, rope - 2 * u, 46 * u, 6 * u);
    ctx.fillStyle = '#c47a42';
    ctx.fillRect(-23 * u, rope - 2 * u, 46 * u, 2.4 * u);
    ctx.restore();
  }
}
