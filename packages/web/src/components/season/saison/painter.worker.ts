import { paintSheets } from './landscape';
import type { PaintAnswer, PaintRequest } from './painter';

// Paints the valley away from the page's own thread: ten thousand strokes take a moment.

self.onmessage = ({ data }: MessageEvent<PaintRequest>) => {
  const sheets = paintSheets(data, (width, height) => new OffscreenCanvas(width, height));
  const images = sheets.map((sheet) => sheet.transferToImageBitmap());
  self.postMessage({ id: data.id, images } satisfies PaintAnswer, { transfer: images });
};
