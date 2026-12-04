import { describe, expect, it } from "vitest";
import { homography, invert } from "./homography";
import { autoFloorMask, defaultPoints, lightMap, rectMm } from "./own-photo";

/** Синтетична „снимка“: стена горе (светла), под долу (кафяв, с леки ивици), кутия-мебел върху пода */
function scene(w: number, h: number) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      let c: [number, number, number] = [225, 222, 215]; // стена
      if (y > h * 0.55) c = (Math.floor(x / 12) % 2 ? [150, 110, 75] : [140, 102, 70]) as [number, number, number]; // под
      if (y > h * 0.6 && y < h * 0.75 && x > w * 0.4 && x < w * 0.6) c = [40, 60, 120]; // синя мебел
      data.set([...c, 255], i);
    }
  return { width: w, height: h, data, colorSpace: "srgb" } as ImageData;
}

describe("автоматичната маска на пода", () => {
  const w = 400;
  const h = 260;
  const img = scene(w, h);
  const pts = defaultPoints(w, h);
  const pxToMm = invert(homography(rectMm(3, 3), pts));
  const m = autoFloorMask(img, pts, pxToMm);
  const at = (x: number, y: number) => m[Math.round(y) * w + Math.round(x)];

  it("покрива пода и в ъглите извън четирите точки", () => {
    expect(at(w * 0.5, h * 0.9)).toBeGreaterThan(200);
    expect(at(w * 0.03, h * 0.97)).toBeGreaterThan(200);
    expect(at(w * 0.97, h * 0.6)).toBeGreaterThan(200);
  });
  it("не стига до стената и мебелта", () => {
    expect(at(w * 0.5, h * 0.2)).toBeLessThan(30);
    expect(at(w * 0.5, h * 0.67)).toBeLessThan(30);
  });
  it("светлината по пода е средно около 1 след деленето", () => {
    const { albedo } = lightMap(img, m);
    expect(albedo).toBeGreaterThan(0.15);
    expect(albedo).toBeLessThan(0.3);
  });
});
