import { describe, expect, it } from "vitest";
import { baseScale, clampOffset, sourceRect } from "./crop-math";

const VIEW = 280;
const wide = { w: 1400, h: 700 }; // short side 700 -> scale 0.4 at zoom 1

describe("crop math", () => {
  it("fills the viewport with the short side at zoom 1", () => {
    expect(baseScale(wide, VIEW)).toBeCloseTo(0.4);
  });
  it("shows the middle square of the picture when it is centred", () => {
    const rect = sourceRect({ x: 0, y: 0 }, wide, VIEW, 1);
    expect(rect.size).toBeCloseTo(700);
    expect(rect.sx).toBeCloseTo(350); // (1400 - 700) / 2
    expect(rect.sy).toBeCloseTo(0);
  });
  it("shows a smaller square when zoomed in", () => {
    const rect = sourceRect({ x: 0, y: 0 }, wide, VIEW, 2);
    expect(rect.size).toBeCloseTo(350);
    expect(rect.sx).toBeCloseTo(525); // centred: (1400 - 350) / 2
    expect(rect.sy).toBeCloseTo(175);
  });
  it("moves the window the opposite way to a drag", () => {
    // Dragging the picture to the right (positive x) shows more of its left side.
    const rect = sourceRect({ x: 40, y: 0 }, wide, VIEW, 1);
    expect(rect.sx).toBeCloseTo(350 - 40 / 0.4);
  });
  it("never lets the picture leave a gap in the window", () => {
    // Zoom 1: a 1400x700 picture is 560x280 on screen, so it can move 140px sideways and not at all up or down.
    expect(clampOffset({ x: 500, y: 90 }, wide, VIEW, 1)).toEqual({ x: 140, y: 0 });
    expect(clampOffset({ x: -500, y: -90 }, wide, VIEW, 1)).toEqual({ x: -140, y: -0 });
    // Zoom 2: 1120x560, so 420px sideways and 140px up or down.
    expect(clampOffset({ x: 999, y: 999 }, wide, VIEW, 2)).toEqual({ x: 420, y: 140 });
    expect(clampOffset({ x: 10, y: -20 }, wide, VIEW, 2)).toEqual({ x: 10, y: -20 });
  });
  it("keeps the window inside the picture at the extremes", () => {
    const far = clampOffset({ x: 9999, y: 9999 }, wide, VIEW, 3);
    const rect = sourceRect(far, wide, VIEW, 3);
    expect(rect.sx).toBeGreaterThanOrEqual(-1e-6);
    expect(rect.sy).toBeGreaterThanOrEqual(-1e-6);
    const other = clampOffset({ x: -9999, y: -9999 }, wide, VIEW, 3);
    const rect2 = sourceRect(other, wide, VIEW, 3);
    expect(rect2.sx + rect2.size).toBeLessThanOrEqual(wide.w + 1e-6);
    expect(rect2.sy + rect2.size).toBeLessThanOrEqual(wide.h + 1e-6);
  });
});
