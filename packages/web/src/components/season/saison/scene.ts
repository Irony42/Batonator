import { Heavens, Valley } from './ambience';
import { growTree, stageOf, type Stage } from './landscape';
import type { Look } from './looks';
import { createPainter } from './painter';
import { Perches } from './perches';
import { airOf } from './sprites';
import { Weather, type Pointer } from './weather';

// Puts the valley behind the page and runs it. Back to front: the sky, what moves in it, the far
// side, the great tree and the ground, the air, then for the opening the valley as it was before
// (last season, or the other time of day), wiped away by today's. All canvases, all decoration.

export interface SceneOptions {
  look: Look;
  /** What the valley looked like before: the opening turns it into `look`. */
  from: Look | null;
  /** Less motion asked: one still picture, nothing moves. */
  still: boolean;
  /** The valley is painted, the opening starts. */
  onReady: () => void;
}

/** Sharp enough on a dense screen, without painting four times the pixels. */
const MAX_SCALE = 1.5;
const TURN = 1.9;

function layer(host: HTMLElement, name: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.className = `scene-layer scene-${name}`;
  host.append(canvas);
  return canvas;
}

const easeOut = (t: number) => 1 - (1 - t) ** 3;

export function startScene(host: HTMLElement, options: SceneOptions): () => void {
  const { look, from, still, onReady } = options;
  if (!document.createElement('canvas').getContext('2d')) {
    onReady();
    return () => {};
  }
  const names = ['sky', 'heavens', 'far', 'near', 'air'] as const;
  const canvases = Object.fromEntries(names.map((name) => [name, layer(host, name)])) as Record<
    (typeof names)[number],
    HTMLCanvasElement
  >;
  const heavensCtx = canvases.heavens.getContext('2d')!;
  const airCtx = canvases.air.getContext('2d')!;
  const painter = createPainter();
  // Last season's valley has its own painter: both at once.
  const pastPainter = from && !still ? createPainter() : null;
  const pointer: Pointer = { x: -999, y: -999, vx: 0, vy: 0, at: -Infinity };

  let disposed = false;
  let frame = 0;
  let stage: Stage;
  let scale = 1;
  let heavens: Heavens;
  let valley: Valley;
  let weather: Weather;
  let past: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null = null;
  let front: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null = null;
  /** Seconds since the opening began. */
  let clock = 0;
  let scrolled = window.scrollY;
  let lookX = 0;
  let slow = 0;
  let painted = { w: 0, h: 0 };

  const perches = new Perches(look, (...thing) => weather.release(...thing));

  function size(canvas: HTMLCanvasElement, w: number, h: number) {
    canvas.width = Math.ceil(w * scale);
    canvas.height = Math.ceil(h * scale);
  }

  /** Paints the valley for this window; again when the window changes. */
  async function paint(opening: boolean) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    painted = { w, h };
    const sharp = Math.min(MAX_SCALE, window.devicePixelRatio || 1);
    const before =
      opening && from
        ? pastPainter?.paint({ look: from, w, h, scale: Math.min(1, sharp), flat: true })
        : null;
    const [sky, far, near] = await painter.paint({ look, w, h, scale: sharp, flat: false });
    const old = await before;
    pastPainter?.dispose();
    if (disposed) return;
    // Only now: the current canvases keep moving, at their own scale, while the new ones are painted.
    scale = sharp;
    stage = stageOf(w, h);
    for (const [name, image] of [
      ['sky', sky],
      ['far', far],
      ['near', near],
    ] as const) {
      size(canvases[name], w, h);
      canvases[name].getContext('2d')!.drawImage(image!, 0, 0);
    }
    size(canvases.heavens, w, h);
    size(canvases.air, w, h);
    const tree = growTree(stage);
    heavens = new Heavens(look, stage);
    valley = new Valley(look, stage, tree);
    weather = new Weather(look, stage, tree, (mote) => perches.land(mote));
    if (old) {
      const canvas = layer(host, 'past');
      size(canvas, w, h);
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(old[0]!, 0, 0, canvas.width, canvas.height);
      past = { canvas, ctx };
    }
  }

  /** Today's valley spreads from the great tree, its edge as ragged as a brush. */
  function wipe(t: number) {
    if (!past) return;
    const { canvas, ctx } = past;
    const progress = t / TURN;
    if (progress >= 1) {
      canvas.remove();
      past = null;
      return;
    }
    if (progress <= 0) return;
    const x = stage.tree.x * scale;
    const y = (stage.tree.y - stage.tree.height * 0.6) * scale;
    const reach = Math.hypot(Math.max(x, canvas.width - x), Math.max(y, canvas.height - y)) * 1.25;
    const r = progress ** 1.7 * reach;
    ctx.globalCompositeOperation = 'destination-out';
    const hole = ctx.createRadialGradient(x, y, r * 0.72, x, y, r + 1);
    hole.addColorStop(0, 'rgb(0 0 0 / 1)');
    hole.addColorStop(1, 'rgb(0 0 0 / 0)');
    ctx.fillStyle = hole;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < 46; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const d = r * (0.86 + Math.random() * 0.24);
      const s = (14 + Math.random() * 74) * stage.u * scale;
      const bx = x + Math.cos(a) * d;
      const by = y + Math.sin(a) * d;
      const dab = ctx.createRadialGradient(bx, by, 0, bx, by, s);
      dab.addColorStop(0, 'rgb(0 0 0 / 0.95)');
      dab.addColorStop(0.5, 'rgb(0 0 0 / 0.6)');
      dab.addColorStop(1, 'rgb(0 0 0 / 0)');
      ctx.fillStyle = dab;
      ctx.fillRect(bx - s, by - s, s * 2, s * 2);
    }
  }

  /** The camera: it settles as the page opens, then follows the pointer from afar. */
  function camera(dt: number) {
    const settle = from ? 1 - easeOut(Math.min(1, clock / 3.4)) : 0;
    const aim = pointer.at === -Infinity ? 0 : (pointer.x / stage.w - 0.5) * 2;
    lookX += (aim - lookX) * Math.min(1, dt * 2.2);
    const place = (canvas: HTMLCanvasElement, depth: number) => {
      canvas.style.transform = `translate3d(${(-lookX * depth * 9).toFixed(2)}px, 0, 0) scale(${(1 + depth * 0.016 + settle * depth * 0.11).toFixed(4)})`;
    };
    place(canvases.far, 0.4);
    place(canvases.near, 1);
  }

  /** Drawings tied to a layer follow it. */
  function follow(ctx: CanvasRenderingContext2D) {
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    // The sprites are drawn much smaller than they are.
    ctx.imageSmoothingQuality = 'medium';
  }

  function draw(t: number, dt: number) {
    heavensCtx.setTransform(1, 0, 0, 1, 0, 0);
    heavensCtx.clearRect(0, 0, canvases.heavens.width, canvases.heavens.height);
    follow(heavensCtx);
    heavens.draw(heavensCtx, t, dt);
    airCtx.setTransform(1, 0, 0, 1, 0, 0);
    airCtx.clearRect(0, 0, canvases.air.width, canvases.air.height);
    follow(airCtx);
    valley.draw(airCtx, t, dt, weather.wind(stage.h / 2));
    weather.draw(airCtx, scale);
  }

  let last = 0;
  let time = 40;
  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    const dt = Math.min(0.1, (now - last) / 1000 || 0.016);
    // A tired machine: fewer pixels for what moves.
    if (clock > 4 && now - last < 400) slow = now - last > 30 ? slow + 1 : Math.max(0, slow - 1);
    last = now;
    if (slow > 90 && scale > 0.7) {
      slow = 0;
      scale = Math.max(0.6, scale * 0.6);
      size(canvases.heavens, stage.w, stage.h);
      size(canvases.air, stage.w, stage.h);
    }
    time += dt;
    clock += dt;
    wipe(clock - 0.35);
    camera(dt);
    weather.step(dt, now, pointer);
    perches.step(now, pointer, weather.gust);
    draw(time, dt);
    if (front) {
      front.ctx.setTransform(1, 0, 0, 1, 0, 0);
      front.ctx.clearRect(0, 0, front.canvas.width, front.canvas.height);
      if (!weather.drawNear(front.ctx, scale)) {
        front.canvas.remove();
        front = null;
      }
    }
  }

  const onPointer = (event: PointerEvent) => {
    const now = performance.now();
    const gap = Math.max(8, now - pointer.at) / 1000;
    if (gap < 0.2) {
      pointer.vx = Math.max(-1600, Math.min(1600, (event.clientX - pointer.x) / gap));
      pointer.vy = Math.max(-1600, Math.min(1600, (event.clientY - pointer.y) / gap));
    }
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.at = now;
  };
  const onScroll = () => {
    weather.scroll(window.scrollY - scrolled);
    scrolled = window.scrollY;
    perches.scroll();
  };
  let resizing: ReturnType<typeof setTimeout> | undefined;
  let repainting = false;
  // On a phone, the address bar comes and goes: the picture stretches, no need to repaint.
  const fits = () =>
    window.innerWidth === painted.w && Math.abs(window.innerHeight - painted.h) < 130;
  /** One at a time: the sizes passed through meanwhile are never painted. */
  async function repaint() {
    if (repainting) return;
    repainting = true;
    while (!disposed && !fits()) await paint(false);
    repainting = false;
    if (still && !disposed) stillLife();
  }
  const onResize = () => {
    clearTimeout(resizing);
    resizing = setTimeout(() => void repaint(), 180);
  };

  /** Everything at rest: the same valley, its light and its weather, in one picture. */
  function stillLife() {
    perches.update();
    perches.scatter(airOf(look));
    draw(41, 0);
  }

  let watch: ReturnType<typeof setInterval> | undefined;
  void paint(true).then(() => {
    if (disposed) return;
    host.dataset.ready = 'true';
    window.addEventListener('resize', onResize);
    // The window may have changed while the valley was being painted.
    if (!fits()) onResize();
    onReady();
    if (still) {
      stillLife();
      // The tiles still come and go; the snow on them must follow.
      watch = setInterval(() => {
        perches.update();
        perches.scatter(airOf(look));
      }, 400);
      return;
    }
    window.addEventListener('pointermove', onPointer, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    if (from) {
      // In front of the page: the host is behind it.
      const canvas = layer(document.body, 'front');
      canvas.setAttribute('aria-hidden', 'true');
      size(canvas, stage.w, stage.h);
      front = { canvas, ctx: canvas.getContext('2d')! };
      weather.open();
      heavens.open();
    }
    perches.update();
    frame = requestAnimationFrame(tick);
  });

  return () => {
    disposed = true;
    cancelAnimationFrame(frame);
    clearTimeout(resizing);
    clearInterval(watch);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('pointermove', onPointer);
    window.removeEventListener('scroll', onScroll);
    painter.dispose();
    pastPainter?.dispose();
    perches.dispose();
    front?.canvas.remove();
    host.replaceChildren();
    delete host.dataset.ready;
  };
}
