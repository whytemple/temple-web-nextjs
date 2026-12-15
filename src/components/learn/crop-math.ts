// PURE geometry for the profile-picture cropper (no DOM). The picture sits in a square viewport (the round window the
// learner sees through). At zoom 1 the picture just covers the viewport (its short side equals the viewport); more zoom
// scales it up. `offset` is how far the picture's centre is from the viewport's centre, in screen pixels. The picture
// may never leave a gap inside the window, so the offset is clamped.

export type Size = { w: number; h: number };
export type Offset = { x: number; y: number };

export const MIN_ZOOM = 1;
export const MAX_ZOOM = 4;

/** Screen pixels per picture pixel at zoom 1: the short side fills the viewport. */
export const baseScale = (img: Size, view: number): number => view / Math.min(img.w, img.h);

const clamp = (value: number, limit: number) => Math.min(limit, Math.max(-limit, value));

/** Keeps the picture covering the whole viewport. */
export function clampOffset(offset: Offset, img: Size, view: number, zoom: number): Offset {
  const scale = baseScale(img, view) * zoom;
  return {
    x: clamp(offset.x, Math.max(0, (img.w * scale - view) / 2)),
    y: clamp(offset.y, Math.max(0, (img.h * scale - view) / 2)),
  };
}

/** The square of the original picture (in its own pixels) that is inside the viewport. */
export function sourceRect(offset: Offset, img: Size, view: number, zoom: number) {
  const scale = baseScale(img, view) * zoom;
  return {
    sx: (img.w * scale - view) / 2 / scale - offset.x / scale,
    sy: (img.h * scale - view) / 2 / scale - offset.y / scale,
    size: view / scale,
  };
}
