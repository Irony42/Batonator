import { describe, expect, it } from 'vitest';
import { cropSquare, initialCrop, pan } from './avatarCrop';

describe('cropSquare', () => {
  it('starts on the largest centred square', () => {
    expect(cropSquare(400, 200, initialCrop(400, 200))).toEqual({ x: 100, y: 0, side: 200 });
    expect(cropSquare(300, 600, initialCrop(300, 600))).toEqual({ x: 0, y: 150, side: 300 });
  });

  it('zooms in around the centre and never leaves the image', () => {
    expect(cropSquare(400, 200, { zoom: 2, centerX: 200, centerY: 100 })).toEqual({
      x: 150,
      y: 50,
      side: 100,
    });
    expect(cropSquare(400, 200, { zoom: 2, centerX: 0, centerY: 999 })).toEqual({
      x: 0,
      y: 100,
      side: 100,
    });
    // Out-of-range zooms are clamped to 1…3.
    expect(cropSquare(300, 300, { zoom: 0.2, centerX: 150, centerY: 150 }).side).toBe(300);
    expect(cropSquare(300, 300, { zoom: 9, centerX: 150, centerY: 150 }).side).toBe(100);
  });
});

describe('pan', () => {
  it('moves the square against the drag, scaled to the source, and stops at the edges', () => {
    const start = initialCrop(400, 200);
    // A 100 px preview of a 200 px square: 1 px of drag is 2 px of source.
    expect(pan(400, 200, start, 10, 0, 100)).toMatchObject({ centerX: 180, centerY: 100 });
    expect(pan(400, 200, start, -500, 0, 100)).toMatchObject({ centerX: 300, centerY: 100 });
  });
});
