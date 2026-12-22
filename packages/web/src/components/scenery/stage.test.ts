import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cover, fitText, margins, play } from './stage';

/** Frames under the test's control. */
let frames: FrameRequestCallback[] = [];
let now = 0;
const next = (ms: number) => {
  now += ms;
  const due = frames;
  frames = [];
  for (const frame of due) frame(now);
};

const ctx = {
  setTransform: vi.fn(),
  clearRect: vi.fn(),
  measureText: () => ({ width: 500 }),
} as unknown as CanvasRenderingContext2D;

beforeEach(() => {
  frames = [];
  now = 1000;
  vi.stubGlobal('requestAnimationFrame', (frame: FrameRequestCallback) => frames.push(frame));
  vi.stubGlobal('cancelAnimationFrame', () => (frames = []));
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('margins', () => {
  it('are on both sides of the page', () => {
    expect(margins(1440)).toEqual([
      { left: 0, right: 160 },
      { left: 1280, right: 1440 },
    ]);
  });

  it('are none when the page takes the window', () => {
    expect(margins(390)).toEqual([]);
    expect(margins(1200)).toEqual([]);
  });
});

describe('play', () => {
  it('paints one picture and no more when still', () => {
    const paint = vi.fn();
    play(document.createElement('canvas'), { still: true, layout: () => {}, paint });
    expect(paint).toHaveBeenCalledTimes(1);
    expect(frames).toHaveLength(0);
  });

  it('paints only when something moves', () => {
    const paint = vi.fn();
    let moving = true;
    play(document.createElement('canvas'), {
      still: false,
      layout: () => {},
      paint,
      moves: () => moving,
    });
    next(16);
    next(16);
    moving = false;
    next(16);
    expect(paint).toHaveBeenCalledTimes(2);
  });

  it('keeps the scene when a phone’s address bar comes and goes', () => {
    const layout = vi.fn();
    const stop = play(document.createElement('canvas'), {
      still: false,
      layout,
      paint: () => {},
    });
    const { innerHeight } = window;
    window.innerHeight = innerHeight - 60;
    window.dispatchEvent(new Event('resize'));
    expect(layout).toHaveBeenCalledTimes(1);
    window.innerHeight = innerHeight - 300;
    window.dispatchEvent(new Event('resize'));
    expect(layout).toHaveBeenCalledTimes(2);
    window.innerHeight = innerHeight;
    stop();
  });
});

describe('cover', () => {
  it('stays until it is told to leave, then says when it is gone', () => {
    const seen: number[] = [];
    const gone = vi.fn();
    const running = cover(document.createElement('canvas'), 0.4, (_, leaving) => {
      seen.push(leaving);
    });
    next(16);
    next(200);
    expect(seen).toEqual([0, 0]);
    running.leave(gone);
    next(200);
    next(200);
    expect(gone).not.toHaveBeenCalled();
    next(300);
    expect(seen.at(-1)).toBe(1);
    expect(gone).toHaveBeenCalledTimes(1);
    expect(frames).toHaveLength(0);
  });

  it('is gone at once without a canvas', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const gone = vi.fn();
    cover(document.createElement('canvas'), 0.4, () => {}).leave(gone);
    expect(gone).toHaveBeenCalledTimes(1);
  });
});

it('fits a text in a width, up to a size', () => {
  const font = (px: number) => `${px}px x`;
  expect(fitText(ctx, 'Batonator', font, 250, 200)).toBe(50);
  expect(fitText(ctx, 'Batonator', font, 5000, 200)).toBe(200);
});
