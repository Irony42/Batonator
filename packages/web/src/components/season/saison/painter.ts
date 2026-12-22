import { paintSheets, type Painting } from './landscape';

export interface PaintRequest extends Painting {
  id: number;
}

export interface PaintAnswer {
  id: number;
  images: ImageBitmap[];
}

export interface Painter {
  paint: (request: Painting) => Promise<CanvasImageSource[]>;
  dispose: () => void;
}

/** Paints in a worker, or on the page's own thread where a worker cannot draw. */
export function createPainter(): Painter {
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return onThePage();
  const worker = new Worker(new URL('./painter.worker.ts', import.meta.url), { type: 'module' });
  const waiting = new Map<number, (images: CanvasImageSource[]) => void>();
  const page = onThePage();
  const asked = new Map<number, PaintRequest>();
  let next = 1;
  let broken = false;
  worker.onmessage = ({ data }: MessageEvent<PaintAnswer>) => {
    waiting.get(data.id)?.(data.images);
    waiting.delete(data.id);
    asked.delete(data.id);
  };
  // A worker that cannot start (blocked, or no 2d context in it): paint here what it was asked.
  worker.onerror = () => {
    broken = true;
    for (const [id, request] of asked) void page.paint(request).then(waiting.get(id));
    waiting.clear();
    asked.clear();
  };
  return {
    paint: (request) => {
      if (broken) return page.paint(request);
      const id = next++;
      return new Promise((resolve) => {
        waiting.set(id, resolve);
        asked.set(id, { ...request, id });
        worker.postMessage({ ...request, id } satisfies PaintRequest);
      });
    },
    dispose: () => worker.terminate(),
  };
}

function onThePage(): Painter {
  return {
    paint: (request) =>
      Promise.resolve(
        paintSheets(request, (width, height) => {
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          return canvas;
        }),
      ),
    dispose: () => {},
  };
}
