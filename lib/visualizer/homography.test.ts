import { describe, expect, it } from "vitest";
import { apply, homography, invert } from "./homography";

describe("homography (под в мм ↔ пиксел)", () => {
  // перспектива: квадрат 2×2 м на пода → трапец на снимката
  const mm: [number, number][] = [
    [0, 0],
    [2000, 0],
    [2000, 2000],
    [0, 2000],
  ];
  const px: [number, number][] = [
    [100, 900],
    [1500, 900],
    [1100, 400],
    [500, 400],
  ];

  it("връща точно 4-те точки и обратната връща мм", () => {
    const H = homography(mm, px);
    mm.forEach((p, i) => {
      const q = apply(H, p);
      expect(q[0]).toBeCloseTo(px[i][0], 6);
      expect(q[1]).toBeCloseTo(px[i][1], 6);
    });
    const Hi = invert(H);
    const back = apply(Hi, [800, 650]);
    expect(apply(H, back)[0]).toBeCloseTo(800, 6);
  });

  it("пета точка от същата равнина не разваля решението", () => {
    const H = homography(mm, px);
    const mid = apply(H, [1000, 1000]);
    const H5 = homography([...mm, [1000, 1000]], [...px, mid]);
    expect(apply(H5, [500, 1500])[0]).toBeCloseTo(apply(H, [500, 1500])[0], 4);
  });
});
