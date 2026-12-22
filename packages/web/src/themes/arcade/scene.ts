import { seeded } from '../../components/season/seeded';
import {
  clamp,
  cover,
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
import { drawSprite, INVADERS, SHIP } from './sprites';

// Arcade néon: the bad jokes come down the margins, a small ship defends the page. It opens as a
// cabinet does: the tube warms up, the title drops, a coin, and the game starts.

const NEON = {
  night: {
    crowd: ['#ff2e97', '#00f0ff', '#f9f871', '#39ff14'],
    ship: '#00f0ff',
    shot: '#f9f871',
    text: '#b8a9df',
  },
  hall: {
    crowd: ['#d6006f', '#0092a0', '#a88400', '#2a9a00'],
    ship: '#1a0b3b',
    shot: '#d6006f',
    text: '#54437c',
  },
};

const PIXEL = 3;
const WIDE = 11 * PIXEL;
const TALL = 8 * PIXEL;
/** The crowd moves in jumps, as the first machines did. */
const JUMP = 0.5;
const ROWS = 4;

interface Wave {
  left: number;
  right: number;
  columns: number;
  x: number;
  y: number;
  way: 1 | -1;
  alive: boolean[];
  pose: number;
  next: number;
  ship: number;
  /** Seconds before the next shot, and before the next wave once this one is down. */
  loads: number;
  empty: number;
  shots: { x: number; y: number }[];
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  colour: string;
}

const STEP_X = WIDE + 13;
const STEP_Y = TALL + 15;

function page(canvas: HTMLCanvasElement, { night, still }: Look) {
  const neon = NEON[night ? 'night' : 'hall'];
  let waves: Wave[] = [];
  let stars: { x: number; y: number; far: number; blink: number }[] = [];
  let sparks: Spark[] = [];
  let score = 0;

  const enter = (wave: Wave, h: number) => {
    wave.x = wave.left + 12;
    wave.y = 104;
    wave.way = 1;
    wave.alive = Array<boolean>(wave.columns * Math.min(ROWS, Math.floor(h / 170))).fill(true);
    wave.empty = 0;
  };

  function march(wave: Wave, { dt, h, pointer }: Stage) {
    wave.next -= dt;
    const wide = (wave.columns - 1) * STEP_X + WIDE;
    if (wave.next <= 0) {
      wave.next = JUMP;
      wave.pose = 1 - wave.pose;
      const x = wave.x + wave.way * 7;
      if (x < wave.left + 8 || x + wide > wave.right - 8) {
        wave.way = wave.way === 1 ? -1 : 1;
        wave.y += 16;
      } else {
        wave.x = x;
      }
      // They reached the bottom: nobody loses here, they start again.
      if (wave.y + ROWS * STEP_Y > h - 110) enter(wave, h);
    }

    const alive = wave.alive.flatMap((up, i) => (up ? [i] : []));
    if (alive.length === 0) {
      wave.empty += dt;
      if (wave.empty > 1.6) enter(wave, h);
    }
    const near = pointer.inside && pointer.x > wave.left - 40 && pointer.x < wave.right + 40;
    const target = alive.at(-1);
    const aim = near
      ? pointer.x
      : target === undefined
        ? (wave.left + wave.right) / 2
        : wave.x + (target % wave.columns) * STEP_X + WIDE / 2;
    const reach = clamp((aim - wave.left - 22) / (wave.right - wave.left - 44));
    const goal = wave.left + 22 + reach * (wave.right - wave.left - 44);
    wave.ship +=
      Math.sign(goal - wave.ship) * Math.min(Math.abs(goal - wave.ship), dt * (near ? 420 : 70));

    wave.loads -= dt;
    if (wave.loads <= 0 && target !== undefined && Math.abs(goal - wave.ship) < 4) {
      wave.loads = near ? 0.45 : 2.1;
      wave.shots.push({ x: wave.ship, y: h - 56 });
    }
    for (const shot of wave.shots) {
      shot.y -= dt * 460;
      const column = Math.floor((shot.x - wave.x) / STEP_X);
      const row = Math.floor((shot.y - wave.y) / STEP_Y);
      const i = row * wave.columns + column;
      if (column < 0 || column >= wave.columns || row < 0 || !wave.alive[i]) continue;
      if (shot.x - wave.x - column * STEP_X > WIDE || shot.y - wave.y - row * STEP_Y > TALL)
        continue;
      wave.alive[i] = false;
      shot.y = -99;
      score += 10;
      const colour = neon.crowd[row % neon.crowd.length]!;
      for (let k = 0; k < 14; k += 1) {
        const turn = (k / 14) * Math.PI * 2;
        const speed = 50 + (k % 3) * 45;
        sparks.push({
          x: wave.x + column * STEP_X + WIDE / 2,
          y: wave.y + row * STEP_Y + TALL / 2,
          vx: Math.cos(turn) * speed,
          vy: Math.sin(turn) * speed,
          age: 0,
          colour,
        });
      }
    }
    wave.shots = wave.shots.filter((shot) => shot.y > 60);
  }

  return play(canvas, {
    still,
    layout(w, h) {
      const r = seeded(80);
      waves = margins(w).map(({ left, right }, side) => {
        const columns = Math.max(1, Math.min(5, Math.floor((right - left - 40) / STEP_X)));
        const wave: Wave = {
          left,
          right,
          columns,
          x: 0,
          y: 0,
          way: 1,
          alive: [],
          pose: 0,
          next: side * (JUMP / 2),
          ship: (left + right) / 2,
          loads: 1 + side,
          empty: 0,
          shots: [],
        };
        enter(wave, h);
        return wave;
      });
      sparks = [];
      stars = Array.from({ length: Math.round((w * h) / 16000) }, () => ({
        x: r() * w,
        y: r(),
        far: 0.25 + r() * 0.75,
        blink: r() * 6,
      }));
    },
    // Thirty pictures a second are plenty for pixels, fewer when only the stars move.
    pace: () => (waves.length > 0 ? 0.03 : 0.12),
    slowest: 0.13,
    moves(stage) {
      for (const wave of waves) march(wave, stage);
      for (const spark of sparks) {
        spark.age += stage.dt;
        spark.x += spark.vx * stage.dt;
        spark.y += spark.vy * stage.dt;
      }
      sparks = sparks.filter((spark) => spark.age < 0.5);
      return true;
    },
    paint({ ctx, h, t }) {
      ctx.fillStyle = night ? '#f5efff' : '#cdbbe8';
      for (const { x, y, far, blink } of stars) {
        const size = far > 0.8 ? 3 : 2;
        ctx.globalAlpha = (night ? 0.55 : 0.6) * far * (Math.sin(t * 2 + blink) > -0.7 ? 1 : 0.3);
        ctx.fillRect(Math.round(x), Math.round((y * h + t * far * 14) % h), size, size);
      }
      ctx.globalAlpha = night ? 0.8 : 0.75;
      for (const wave of waves) {
        wave.alive.forEach((up, i) => {
          if (!up) return;
          const row = Math.floor(i / wave.columns);
          ctx.fillStyle = neon.crowd[row % neon.crowd.length]!;
          drawSprite(
            ctx,
            INVADERS[row % INVADERS.length]![wave.pose]!,
            Math.round(wave.x + (i % wave.columns) * STEP_X),
            wave.y + row * STEP_Y,
            PIXEL,
          );
        });
        ctx.fillStyle = neon.ship;
        drawSprite(ctx, SHIP, Math.round(wave.ship) - WIDE / 2, h - 52, PIXEL);
        ctx.fillRect(wave.left + 12, h - 26, wave.right - wave.left - 24, 3);
        ctx.fillStyle = neon.shot;
        for (const { x, y } of wave.shots) ctx.fillRect(x - 2, y, 4, 13);
      }
      for (const { x, y, age, colour } of sparks) {
        ctx.fillStyle = colour;
        ctx.globalAlpha = Math.max(0, 1 - age * 2);
        ctx.fillRect(Math.round(x / 3) * 3, Math.round(y / 3) * 3, 5, 5);
      }
      const [first, second] = waves;
      if (first && second && first.right > 130) {
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = neon.text;
        ctx.font = '400 10px "Press Start 2P"';
        ctx.textAlign = 'center';
        ctx.fillText(`1UP ${String(score).padStart(5, '0')}`, first.right / 2, 40);
        ctx.fillText(
          `HI ${String(Math.max(4200, score)).padStart(5, '0')}`,
          (second.left + second.right) / 2,
          40,
        );
        ctx.textAlign = 'left';
      }
      ctx.globalAlpha = 1;
    },
  });
}

const LINES = [
  'NO JOKE, NO GAME',
  'NEW WEEK, NEW BAD JOKE',
  'PLAYER 1 : LE COMIQUE',
  'WARNING : HUMOUR FAIBLE',
  'NEXT STAGE : LA MACHINE A CAFE',
  'BOSS FINAL : LE VENDREDI',
  'BONUS STAGE DU SAMEDI',
] as const;

/** The setting sun and the grid running towards us. */
function road({ ctx, w, h, t }: Stage, appears: number) {
  const horizon = h * 0.66;
  const r = Math.min(w * 0.3, h * 0.34);
  ctx.save();
  ctx.globalAlpha = appears;
  ctx.beginPath();
  ctx.rect(0, 0, w, horizon);
  ctx.clip();
  const sun = ctx.createLinearGradient(0, horizon - r * 1.3, 0, horizon);
  sun.addColorStop(0, '#f9f871');
  sun.addColorStop(0.55, '#ff2e97');
  sun.addColorStop(1, '#6a1b9a');
  ctx.fillStyle = sun;
  ctx.beginPath();
  ctx.arc(w / 2, horizon - r * 0.28 + (1 - appears) * r, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0d0221';
  for (let i = 0; i < 8; i += 1) {
    const y = horizon - r * 0.75 + (((i + t * 0.6) % 8) / 8) * r * 0.75;
    ctx.fillRect(w / 2 - r, y, r * 2, 2 + ((y - horizon + r * 0.75) / r) * 14);
  }
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = appears * 0.85;
  ctx.strokeStyle = '#ff2e97';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, horizon);
  ctx.lineTo(w, horizon);
  for (let i = -14; i <= 14; i += 1) {
    ctx.moveTo(w / 2 + i * w * 0.035, horizon);
    ctx.lineTo(w / 2 + i * w * 0.22, h);
  }
  for (let i = 0; i < 10; i += 1) {
    const deep = ((i + t * 3) % 10) / 10;
    const y = horizon + deep ** 2.6 * (h - horizon);
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  ctx.stroke();
  ctx.restore();
}

const pixels = (px: number) => `400 ${px}px "Press Start 2P"`;

function opening(canvas: HTMLCanvasElement, line: string) {
  const r = seeded(1978);
  const holes = Array.from({ length: 4096 }, () => r());

  function title({ ctx, w, h, t }: Stage) {
    const word = 'BATONATOR';
    const size = Math.round(fitText(ctx, word, pixels, w * 0.84, 104));
    ctx.font = pixels(size);
    const wide = ctx.measureText(word).width;
    const y = h * 0.4;
    const deep = Math.max(3, Math.round(size / 12));
    [...word].forEach((letter, i) => {
      const p = step(t, 0.3 + i * 0.055, 0.34);
      if (p === 0) return;
      const x = (w - wide) / 2 + (wide / word.length) * i;
      // It falls in jumps of a few pixels.
      const at = Math.round((y - (1 - overshoot(p)) * h * 0.5) / 6) * 6;
      ctx.fillStyle = '#5b1aa8';
      ctx.fillText(letter, x + deep * 2, at + deep * 2);
      ctx.fillStyle = '#ff2e97';
      ctx.fillText(letter, x + deep, at + deep);
      ctx.fillStyle = i % 9 === Math.floor(t * 14) % 9 ? '#ffffff' : '#00f0ff';
      ctx.fillText(letter, x, at);
    });

    ctx.textAlign = 'center';
    const small = Math.max(9, Math.min(17, w * 0.026));
    ctx.font = pixels(small);
    if (t > 0.95) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = small * 0.7;
      ctx.strokeStyle = '#0d0221';
      ctx.strokeText(line, w / 2, y + size * 0.95);
      ctx.fillStyle = '#f9f871';
      ctx.fillText(line, w / 2, y + size * 0.95);
    }
    const paid = t > 1.62;
    if (t > 1 && (paid ? t % 0.16 < 0.1 : t % 0.4 < 0.28)) {
      ctx.fillStyle = paid ? '#39ff14' : '#ffffff';
      ctx.fillText(paid ? 'PLAYER 1 READY' : 'INSERT COIN', w / 2, h * 0.83);
    }
    ctx.fillStyle = '#b8a9df';
    ctx.fillText(`CREDIT ${paid ? '01' : '00'}`, w / 2, h * 0.93);

    // The coin spins down into the slot.
    const drop = step(t, 1.05, 0.57);
    if (drop > 0 && drop < 1) {
      const turn = Math.abs(Math.cos(t * 15));
      const big = small * 2.2;
      const at = -big + drop ** 1.7 * (h * 0.83 + big - small);
      ctx.fillStyle = '#ff9f1c';
      ctx.fillRect(w / 2 - (big * turn) / 2 - 3, at - big / 2, big * turn + 6, big);
      ctx.fillStyle = '#f9f871';
      ctx.fillRect(w / 2 - (big * turn) / 2, at - big / 2 - 3, big * turn, big + 6);
      ctx.fillStyle = '#ff9f1c';
      ctx.fillRect(w / 2 - 2 * turn, at - big / 4, 4 * turn, big / 2);
    }
    ctx.textAlign = 'left';
  }

  return cover(canvas, 0.75, (stage, leaving) => {
    const { ctx, w, h, t } = stage;
    ctx.fillStyle = '#0d0221';
    ctx.fillRect(0, 0, w, h);
    road(stage, easeOut(step(t, 0.18, 0.6)));
    title(stage);
    ctx.fillStyle = 'rgb(0 0 0 / 0.22)';
    for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1.5);

    // The tube warms up: a line of light that opens.
    const warm = step(t, 0.04, 0.24);
    if (warm < 1) {
      const open = (easeOut(warm) * h) / 2;
      ctx.fillStyle = '#05010f';
      ctx.fillRect(0, 0, w, h / 2 - open);
      ctx.fillRect(0, h / 2 + open, w, h / 2 - open);
      ctx.fillStyle = `rgb(255 255 255 / ${0.9 - warm * 0.9})`;
      ctx.fillRect(0, h / 2 - open - 2, w, open * 2 + 4);
    }

    // The picture goes away pixel by pixel, from the middle.
    if (leaving > 0) {
      const size = Math.max(24, Math.round(Math.max(w, h) / 44));
      const far = Math.hypot(w, h) / 2;
      for (let row = 0; row * size < h; row += 1) {
        for (let column = 0; column * size < w; column += 1) {
          const x = column * size;
          const y = row * size;
          const away = Math.hypot(x + size / 2 - w / 2, y + size / 2 - h / 2) / far;
          const goes = away * 0.62 + holes[(row * 61 + column) % holes.length]! * 0.3;
          if (leaving > goes + 0.07) {
            ctx.clearRect(x, y, size, size);
          } else if (leaving > goes) {
            ctx.fillStyle = (row + column) % 2 ? '#00f0ff' : '#ff2e97';
            ctx.fillRect(x, y, size, size);
          }
        }
      }
    }
  });
}

export const scenery: Scenery = {
  fonts: ['400 100px "Press Start 2P"'],
  hold: 2100,
  page,
  cover: (canvas) => opening(canvas, LINES[new Date().getDay()]!),
};
