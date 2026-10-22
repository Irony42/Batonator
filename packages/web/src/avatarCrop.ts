// Square crop of a profile photo (#72), done in the browser before the upload.

/** What the person chose: how much to zoom, and the centre of the square in the source image. */
export interface Crop {
  zoom: number;
  centerX: number;
  centerY: number;
}

export const MAX_ZOOM = 3;

/** The largest centred square: what the editor shows first. */
export function initialCrop(width: number, height: number): Crop {
  return { zoom: 1, centerX: width / 2, centerY: height / 2 };
}

/** The square to cut from the source, kept inside the image whatever the zoom and the centre. */
export function cropSquare(width: number, height: number, crop: Crop) {
  const zoom = Math.min(MAX_ZOOM, Math.max(1, crop.zoom));
  const side = Math.min(width, height) / zoom;
  const clamp = (centre: number, length: number) =>
    Math.min(length - side / 2, Math.max(side / 2, centre));
  return {
    x: clamp(crop.centerX, width) - side / 2,
    y: clamp(crop.centerY, height) - side / 2,
    side,
  };
}

/** Moves the square by a drag of (dx, dy) on a preview `previewSide` pixels wide. */
export function pan(
  width: number,
  height: number,
  crop: Crop,
  dx: number,
  dy: number,
  previewSide: number,
): Crop {
  const { x, y, side } = cropSquare(width, height, crop);
  const scale = side / previewSide;
  // Dragging the picture right shows what is on its left: the centre moves the other way.
  const moved = { ...crop, centerX: x + side / 2 - dx * scale, centerY: y + side / 2 - dy * scale };
  const clamped = cropSquare(width, height, moved);
  return { ...moved, centerX: clamped.x + side / 2, centerY: clamped.y + side / 2 };
}
