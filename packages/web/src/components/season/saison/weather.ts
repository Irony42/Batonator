import type { Stage, Tree } from './landscape';
import type { Look } from './looks';
import { airOf, blurred, butterflies, type Sprite } from './sprites';

// What moves in the air, in front of the valley: leaves, petals, snow, fireflies, butterflies.
// Everything follows one wind, and gets out of the pointer's way.

interface Habits {
  /** How many for a 1440 × 900 screen. */
  count: number;
  /** Speed of the fall, in px a second; negative rises. */
  fall: [number, number];
  size: [number, number];
  /** How wide it swings on its way down. */
  sway: number;
  /** How much of the wind it takes. */
  drift: number;
  /** Turns over in the air, like a leaf. */
  tumbles: boolean;
  /** The share that lets go of the great tree instead of coming from the sky. */
  fromTree: number;
  /** How many more when the page opens. */
  burst: number;
}

const HABITS: Record<'automne' | 'printemps' | 'hiver' | 'ete', Habits> = {
  automne: {
    count: 46,
    fall: [42, 84],
    size: [11, 25],
    sway: 46,
    drift: 1,
    tumbles: true,
    fromTree: 0.55,
    burst: 150,
  },
  printemps: {
    count: 58,
    fall: [26, 54],
    size: [6, 13],
    sway: 34,
    drift: 1.1,
    tumbles: true,
    fromTree: 0.65,
    burst: 190,
  },
  hiver: {
    count: 140,
    fall: [28, 78],
    size: [2.4, 6],
    sway: 16,
    drift: 0.8,
    tumbles: false,
    fromTree: 0,
    burst: 320,
  },
  ete: {
    count: 26,
    fall: [-9, 12],
    size: [5, 14],
    sway: 22,
    drift: 0.7,
    tumbles: false,
    fromTree: 0,
    burst: 26,
  },
};

export interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Turning on itself, and over. */
  turn: number;
  spin: number;
  flip: number;
  flipping: number;
  size: number;
  sprite: Sprite;
  /** 0 far, 1 near: size, speed and strength go with it. */
  depth: number;
  fall: number;
  /** Extra ones, from the opening or shaken off the page: gone for good once out of sight. */
  extra: boolean;
  /** Has already passed up a place to settle. */
  tried: number;
}

/** What settles on the page asks here first. Returns true when the mote has landed. */
export type Land = (mote: Mote) => boolean;

export interface Pointer {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** When it last moved, in ms. */
  at: number;
}

const between = ([a, b]: [number, number]) => a + Math.random() * (b - a);

export class Weather {
  /** Raised by the opening and by gusts, dying down by itself. */
  gust = 0;
  private motes: Mote[] = [];
  private near: {
    image: HTMLCanvasElement;
    x: number;
    y: number;
    vx: number;
    vy: number;
    turn: number;
    spin: number;
    size: number;
  }[] = [];
  private flies: Firefly[] = [];
  private wings: Butterfly[] = [];
  private readonly sprites: Sprite[];
  private readonly habits: Habits;
  private nextGust = 9;
  private time = 0;
  private direction = 1;

  private readonly look: Look;
  private stage: Stage;
  private readonly tree: Tree;
  private readonly land: Land;

  constructor(look: Look, stage: Stage, tree: Tree, land: Land) {
    this.look = look;
    this.stage = stage;
    this.tree = tree;
    this.land = land;
    this.sprites = airOf(look);
    this.habits = HABITS[look.season];
    this.fill();
  }

  private get wanted() {
    const area = Math.min(1.5, (this.stage.w * this.stage.h) / 1_296_000);
    return Math.round(this.habits.count * Math.max(0.35, area));
  }

  /** The air as it is in the middle of an afternoon: things already on their way down. */
  private fill() {
    const { look, stage } = this;
    if (look.season === 'ete') {
      const area = Math.max(0.45, Math.min(1.4, (stage.w * stage.h) / 1_296_000));
      if (look.night) {
        this.flies = Array.from({ length: Math.round(46 * area) }, () => new Firefly(stage));
        return;
      }
      const kinds = butterflies();
      this.wings = Array.from(
        { length: Math.max(3, Math.round(6 * area)) },
        (_, i) => new Butterfly(stage, kinds[i % kinds.length]!, false),
      );
    }
    for (let i = 0; i < this.wanted; i += 1) {
      const mote = this.fresh();
      mote.y = Math.random() * stage.h;
      mote.x = Math.random() * stage.w;
      this.motes.push(mote);
    }
  }

  private fresh(extra = false): Mote {
    const { habits, stage, sprites, tree } = this;
    const depth = Math.random();
    // Snow: many small soft flakes, and a few crystals big enough to see their arms.
    const crystal = this.look.season === 'hiver' && Math.random() < 0.12;
    const sprite =
      this.look.season === 'hiver'
        ? sprites[crystal ? 3 + Math.floor(Math.random() * 5) : 0]!
        : sprites[Math.floor(Math.random() * sprites.length)]!;
    const tip =
      Math.random() < habits.fromTree
        ? tree.tips[Math.floor(Math.random() * tree.tips.length)]
        : undefined;
    const upwind = this.wind(0) > 0 ? -1 : 1;
    const fall = between(habits.fall) * (0.6 + depth * 0.6);
    return {
      x: tip ? tip.x : (Math.random() * 1.3 - 0.15 + upwind * 0.1) * stage.w,
      y: tip ? tip.y : fall > 0 ? -30 - Math.random() * 60 : Math.random() * stage.h,
      vx: 0,
      vy: tip ? 0 : fall,
      turn: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * (habits.tumbles ? 2.2 : 0.7),
      flip: Math.random() * Math.PI * 2,
      flipping: 1.4 + Math.random() * 2.4,
      size: (crystal ? 9 + Math.random() * 8 : between(habits.size)) * (0.55 + depth * 0.65),
      sprite,
      depth,
      fall,
      extra,
      tried: -1,
    };
  }

  /** The wind at this height, in px a second. */
  wind(y: number): number {
    const breeze = 14 * Math.sin(this.time * 0.21) + 10 * Math.sin(this.time * 0.53 + y * 0.004);
    return (
      breeze + 10 + this.gust * this.direction * (0.8 + 0.3 * Math.sin(y * 0.009 + this.time * 2))
    );
  }

  /** The season comes in: a gust full of it, some passing right in front of the reader. */
  open() {
    const { stage, habits, look } = this;
    const scale = Math.max(0.35, Math.min(1.3, stage.w / 1440));
    if (look.season === 'ete') {
      if (look.night) {
        for (const fly of this.flies) fly.rise(stage);
      } else {
        const kinds = butterflies();
        for (let i = 0; i < 34 * scale; i += 1) {
          this.wings.push(new Butterfly(stage, kinds[i % kinds.length]!, true));
        }
      }
    }
    if (look.season === 'ete' && look.night) return;
    this.gust = look.season === 'hiver' ? 460 : look.season === 'ete' ? 60 : 380;
    for (let i = 0; i < habits.burst * scale; i += 1) {
      const mote = this.fresh(true);
      mote.x = -Math.random() * stage.w * 0.9;
      mote.y = Math.random() * stage.h * 1.1 - stage.h * 0.2;
      this.motes.push(mote);
    }
    if (look.season === 'ete') return;
    const soft = this.sprites.map(blurred);
    for (let i = 0; i < 20 * scale; i += 1) {
      this.near.push({
        image: soft[look.season === 'hiver' ? 0 : i % soft.length]!,
        x: -120 - Math.random() * stage.w * 0.9,
        y: Math.random() * stage.h,
        vx: 760 + Math.random() * 900,
        vy: 40 + Math.random() * 160,
        turn: Math.random() * 6,
        spin: (Math.random() - 0.5) * 5,
        size: (look.season === 'hiver' ? 26 : 62) + Math.random() * 100 * scale,
      });
    }
  }

  /** Back into the air: something shaken off the page. */
  release(sprite: Sprite, x: number, y: number, size: number, vx: number) {
    this.motes.push({
      ...this.fresh(true),
      sprite,
      x,
      y,
      size,
      vx: vx * 0.6 + (Math.random() - 0.5) * 60,
      vy: -60 - Math.random() * 90,
      tried: Infinity,
    });
  }

  /** The page scrolls: the air follows, the nearest most. */
  scroll(dy: number) {
    for (const mote of this.motes) mote.y -= dy * (0.1 + mote.depth * 0.3);
  }

  step(dt: number, now: number, pointer: Pointer) {
    this.time += dt;
    this.gust *= Math.exp(-dt * 0.85);
    this.nextGust -= dt;
    if (this.nextGust < 0) {
      this.nextGust = 11 + Math.random() * 12;
      this.gust = Math.max(this.gust, 90 + Math.random() * 110);
    }
    const { stage, habits } = this;
    const stirring = now - pointer.at < 160;
    const kept: Mote[] = [];
    for (const mote of this.motes) {
      mote.flip += mote.flipping * dt;
      mote.turn += mote.spin * dt * (1 + Math.abs(mote.vx) * 0.008);
      const glide = habits.tumbles ? 0.55 + 0.6 * Math.abs(Math.cos(mote.flip)) : 1;
      const vx =
        this.wind(mote.y) * habits.drift * (0.45 + mote.depth * 0.7) +
        Math.sin(mote.flip * 0.8) * habits.sway;
      const ease = Math.min(1, dt * 2.4);
      mote.vx += (vx - mote.vx) * ease;
      mote.vy += (mote.fall * glide - mote.vy) * ease;
      if (stirring) {
        const dx = mote.x - pointer.x;
        const dy = mote.y - pointer.y;
        const d = Math.hypot(dx, dy);
        if (d < 130 && d > 0) {
          const push = (1 - d / 130) ** 2;
          mote.vx += (dx / d) * push * 260 + pointer.vx * push * 0.35;
          mote.vy += (dy / d) * push * 200 + pointer.vy * push * 0.3;
        }
      }
      mote.x += mote.vx * dt;
      mote.y += mote.vy * dt;
      if (mote.vy > 0 && this.land(mote)) {
        if (!mote.extra) kept.push(this.fresh());
        continue;
      }
      const gone =
        mote.y > stage.h + 40 ||
        mote.y < -140 ||
        mote.x > stage.w * (mote.extra ? 1.05 : 1.2) ||
        mote.x < -stage.w * (mote.extra ? 1 : 0.25);
      if (!gone) kept.push(mote);
      else if (!mote.extra) kept.push(this.fresh());
    }
    this.motes = kept;
    this.near = this.near.filter((n) => {
      n.x += n.vx * dt;
      n.y += n.vy * dt;
      n.turn += n.spin * dt;
      return n.x < stage.w + 200;
    });
    for (const fly of this.flies)
      fly.step(dt, stage, stirring || now - pointer.at < 4000 ? pointer : null);
    this.wings = this.wings.filter((w) => w.step(dt, stage, stirring ? pointer : null));
  }

  draw(ctx: CanvasRenderingContext2D, scale: number) {
    const { habits, look } = this;
    for (const mote of this.motes) {
      const over = habits.tumbles ? Math.cos(mote.flip) : 1;
      const cos = Math.cos(mote.turn) * mote.size * scale;
      const sin = Math.sin(mote.turn) * mote.size * scale;
      // Never quite edge on, or it would blink out.
      const thin = Math.sign(over || 1) * Math.max(0.16, Math.abs(over));
      ctx.setTransform(cos * thin, sin * thin, -sin, cos, mote.x * scale, mote.y * scale);
      ctx.globalAlpha =
        look.season === 'hiver'
          ? 0.55 + mote.depth * 0.45
          : look.season === 'ete'
            ? 0.75
            : 0.72 + mote.depth * 0.28;
      ctx.drawImage(mote.sprite, -1, -1, 2, 2);
    }
    ctx.globalAlpha = 1;
    for (const wings of this.wings) wings.draw(ctx, scale);
    if (this.flies.length) {
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      ctx.globalCompositeOperation = 'lighter';
      for (const fly of this.flies) fly.draw(ctx, this.sprites[0]!);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }
  }

  /** What passes right in front of the reader, over the page. False once it has all gone by. */
  drawNear(ctx: CanvasRenderingContext2D, scale: number): boolean {
    for (const n of this.near) {
      const cos = Math.cos(n.turn) * n.size * scale;
      const sin = Math.sin(n.turn) * n.size * scale;
      ctx.setTransform(cos, sin, -sin * 0.7, cos * 0.7, n.x * scale, n.y * scale);
      ctx.globalAlpha = 0.8;
      ctx.drawImage(n.image, -1, -1, 2, 2);
    }
    ctx.globalAlpha = 1;
    return this.near.length > 0;
  }
}

class Firefly {
  private x: number;
  private y: number;
  private angle = Math.random() * 6;
  private readonly speed = 12 + Math.random() * 22;
  private phase = Math.random() * 9;
  private readonly rhythm = 0.5 + Math.random() * 0.7;
  private readonly size = 7 + Math.random() * 12;
  private lift = 0;

  constructor(stage: Stage) {
    this.x = Math.random() * stage.w;
    this.y = stage.h * (0.3 + Math.random() * 0.66);
  }

  /** The opening: they all come up from the grass at once. */
  rise(stage: Stage) {
    this.y = stage.h * (0.84 + Math.random() * 0.2);
    this.lift = 90 + Math.random() * 300;
    this.phase = Math.random() * 1.2;
  }

  step(dt: number, stage: Stage, pointer: Pointer | null) {
    this.phase += dt * this.rhythm;
    this.angle += (Math.random() - 0.5) * dt * 9;
    this.lift *= Math.exp(-dt * 0.9);
    let vx = Math.cos(this.angle) * this.speed;
    let vy = Math.sin(this.angle) * this.speed * 0.7 - this.lift;
    if (pointer) {
      // Curious: the light of a pointer draws them, not too close.
      const dx = pointer.x - this.x;
      const dy = pointer.y - this.y;
      const d = Math.hypot(dx, dy);
      if (d < 300 && d > 1) {
        const pull = d > 60 ? 34 * (1 - d / 300) : -46;
        vx += (dx / d) * pull;
        vy += (dy / d) * pull;
      }
    }
    this.x = (this.x + vx * dt + stage.w + 40) % (stage.w + 40);
    this.y += vy * dt;
    if (this.y < stage.h * 0.1) this.angle = Math.PI / 2;
    if (this.y > stage.h * 0.97) this.angle = -Math.PI / 2;
  }

  draw(ctx: CanvasRenderingContext2D, glow: HTMLCanvasElement) {
    const light = Math.max(0, Math.sin(this.phase * Math.PI)) ** 1.6;
    ctx.globalAlpha = 0.08 + light * 0.92;
    const s = this.size * (0.7 + light * 0.6);
    ctx.drawImage(glow, this.x - 20 - s, this.y - s, s * 2, s * 2);
  }
}

class Butterfly {
  private x: number;
  private y: number;
  private angle: number;
  private phase = Math.random() * 6;
  private aim = 0;
  private wait = 0;
  private readonly speed: number;
  private readonly size = 9 + Math.random() * 9;
  private age = 0;

  private readonly wing: Sprite;

  private readonly passing: boolean;

  constructor(
    stage: Stage,
    wing: Sprite,
    /** One of the crowd that takes off when the page opens, then leaves. */
    passing: boolean,
  ) {
    this.wing = wing;
    this.passing = passing;
    this.x = Math.random() * stage.w;
    this.y = passing
      ? stage.h * (0.9 + Math.random() * 0.2)
      : stage.h * (0.2 + Math.random() * 0.7);
    this.angle = passing ? -Math.PI / 2 + (Math.random() - 0.5) * 1.3 : Math.random() * 6;
    this.aim = this.angle;
    this.speed = passing ? 190 + Math.random() * 230 : 34 + Math.random() * 30;
  }

  /** False once it has flown away for good. */
  step(dt: number, stage: Stage, pointer: Pointer | null): boolean {
    this.age += dt;
    this.phase += dt * (this.passing ? 24 : 13);
    this.wait -= dt;
    if (this.wait < 0) {
      this.wait = 0.5 + Math.random() * 1.4;
      this.aim = this.angle + (Math.random() - 0.5) * (this.passing ? 1.4 : 2.6);
      if (!this.passing) {
        // Never far from the flowers, never out of sight.
        const back = Math.atan2(stage.h * 0.62 - this.y, stage.w * 0.5 - this.x);
        const lost =
          this.x < 20 || this.x > stage.w - 20 || this.y < stage.h * 0.1 || this.y > stage.h - 20;
        if (lost) this.aim = back;
      }
    }
    let scare = 1;
    if (pointer && Math.hypot(pointer.x - this.x, pointer.y - this.y) < 110) {
      this.aim = Math.atan2(this.y - pointer.y, this.x - pointer.x);
      scare = 4;
    }
    this.angle +=
      Math.atan2(Math.sin(this.aim - this.angle), Math.cos(this.aim - this.angle)) *
      Math.min(1, dt * 3 * scare);
    this.x += Math.cos(this.angle) * this.speed * scare * dt;
    this.y += (Math.sin(this.angle) * this.speed * scare + Math.sin(this.phase * 0.5) * 26) * dt;
    return !this.passing || (this.y > -60 && this.x > -60 && this.x < stage.w + 60 && this.age < 9);
  }

  draw(ctx: CanvasRenderingContext2D, scale: number) {
    const open = 0.18 + 0.82 * Math.abs(Math.cos(this.phase));
    const tilt = this.angle + Math.PI / 2;
    const s = this.size * scale;
    const cos = Math.cos(tilt) * s;
    const sin = Math.sin(tilt) * s;
    for (const side of [-1, 1]) {
      ctx.setTransform(
        cos * open * side,
        sin * open * side,
        -sin,
        cos,
        this.x * scale,
        this.y * scale,
      );
      ctx.drawImage(this.wing, -0.05, -1, 2, 2);
    }
    ctx.setTransform(cos, sin, -sin, cos, this.x * scale, this.y * scale);
    ctx.fillStyle = '#2a1a14';
    ctx.beginPath();
    ctx.ellipse(0, 0, 0.09, 0.5, 0, 0, 7);
    ctx.fill();
  }
}
