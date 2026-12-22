/** What a theme paints: its scene behind the page, and the cover its page comes from under. */
export interface Scenery {
  /** The fonts the cover writes with, as `document.fonts.load` takes them. */
  fonts?: readonly string[];
  page: (canvas: HTMLCanvasElement, look: Look) => () => void;
  cover: (canvas: HTMLCanvasElement, look: Look) => Cover;
  /** How long the cover has the screen once it is painted (ms). */
  hold: number;
}

export interface Look {
  night: boolean;
  /** One still picture, nothing moves. */
  still: boolean;
}

export interface Cover {
  /** The page is ready behind: goes away, then calls `done`. */
  leave: (done: () => void) => void;
  stop: () => void;
}

export interface Point {
  x: number;
  y: number;
}

/** What a frame knows of the window. */
export interface Stage {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  /** Seconds since the start, and since the last frame. */
  t: number;
  dt: number;
  pointer: Point & { inside: boolean };
}

/** The width of the page's column (styles/tokens.css), and the least a margin needs for a scene. */
const PAGE = 1120;
const NARROW = 84;

/** The free margins at each side of the page, none when the page takes the whole window. */
export function margins(w: number): { left: number; right: number }[] {
  const side = (w - PAGE) / 2;
  return side < NARROW
    ? []
    : [
        { left: 0, right: side },
        { left: w - side, right: w },
      ];
}

const MAX_SCALE = 2;

/** The window, without its scrollbar: the page is centred in there. */
const room = () => ({ w: document.documentElement.clientWidth, h: window.innerHeight });

function fit(canvas: HTMLCanvasElement): number {
  const scale = Math.min(MAX_SCALE, window.devicePixelRatio || 1);
  const { w, h } = room();
  canvas.width = Math.ceil(w * scale);
  canvas.height = Math.ceil(h * scale);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  return scale;
}

interface Play {
  still: boolean;
  /** The most a frame may last (s): a scene waits for a slow machine, an opening does not. */
  slowest?: number;
  /** The least time between two frames (s), when the scene does not need them all. */
  pace?: () => number;
  /** The window has another size: lays things out again. Called once at the start. */
  layout: (w: number, h: number) => void;
  /** Paints a frame on a clean canvas. */
  paint: (stage: Stage) => void;
  /** Whether something moved since the last frame: the canvas is left alone otherwise. */
  moves?: (stage: Stage) => boolean;
}

/** Runs a scene on a canvas the size of the window until it is stopped. */
export function play(
  canvas: HTMLCanvasElement,
  { still, slowest = 0.05, pace, layout, paint, moves }: Play,
): () => void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return () => {};
  let scale = fit(canvas);
  let built = room();
  const stage: Stage = {
    ctx,
    ...built,
    t: 0,
    dt: 0,
    pointer: { x: -999, y: -999, inside: false },
  };
  let frame = 0;
  let last = 0;
  let stale = true;

  function show() {
    ctx!.setTransform(scale, 0, 0, scale, 0, 0);
    ctx!.clearRect(0, 0, stage.w, stage.h);
    paint(stage);
  }
  function tick(now: number) {
    frame = requestAnimationFrame(tick);
    if (last && pace && (now - last) / 1000 < pace()) return;
    stage.dt = last ? Math.min(slowest, (now - last) / 1000) : 0;
    stage.t += stage.dt;
    last = now;
    if ((moves?.(stage) ?? true) || stale) show();
    stale = false;
  }
  const onResize = () => {
    const { w, h } = room();
    scale = fit(canvas);
    Object.assign(stage, { w, h });
    // A phone's address bar comes and goes with the scroll: the scene stays put.
    if (w !== built.w || Math.abs(h - built.h) > 150) {
      built = { w, h };
      layout(w, h);
    }
    stale = true;
    if (still) show();
  };
  const onPointer = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return;
    Object.assign(stage.pointer, { x: event.clientX, y: event.clientY, inside: true });
  };
  const onLeave = () => (stage.pointer.inside = false);

  layout(built.w, built.h);
  window.addEventListener('resize', onResize);
  if (still) {
    show();
  } else {
    window.addEventListener('pointermove', onPointer, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    frame = requestAnimationFrame(tick);
  }
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('pointermove', onPointer);
    document.documentElement.removeEventListener('pointerleave', onLeave);
  };
}

/**
 * Runs a cover: `paint` gets the time since it began and, once it leaves, how much of its way out
 * is done (0 to 1, over `out` seconds).
 */
export function cover(
  canvas: HTMLCanvasElement,
  out: number,
  paint: (stage: Stage, leaving: number) => void,
): Cover {
  let since = -1;
  let gone: (() => void) | null = null;
  const stop = play(canvas, {
    still: false,
    slowest: 0.4,
    layout: () => {},
    paint: (stage) => {
      if (gone && since < 0) since = stage.t;
      const leaving = gone ? Math.min(1, (stage.t - since) / out) : 0;
      paint(stage, leaving);
      if (leaving === 1) {
        stop();
        gone?.();
      }
    },
  });
  return {
    leave: (done) => {
      gone = done;
      // No canvas: nothing will ever paint its way out.
      if (!canvas.getContext('2d')) done();
    },
    stop,
  };
}

export const clamp = (x: number) => Math.min(1, Math.max(0, x));
/** How much of a step is done: it starts at `from` and lasts `long`. */
export const step = (t: number, from: number, long: number) => clamp((t - from) / long);
export const easeOut = (x: number) => 1 - (1 - x) ** 3;
export const easeInOut = (x: number) => (x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2);
/** Goes past its end, then comes back to it. */
export const overshoot = (x: number) => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2;

/** The size at which a text is `width` wide, no more than `most`. */
export function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  font: (px: number) => string,
  width: number,
  most: number,
): number {
  ctx.font = font(100);
  return Math.min(most, (width / ctx.measureText(text).width) * 100);
}
