import { describe, expect, it } from "vitest";
import { doubtful, rugAsFloor } from "./detect";
import type { RawSegmentation, RoomMasks } from "./image-ops";

const W = 10, H = 10, N = W * H;
/** суров изход с 7 групи; fill задава вероятностите (0..255) по групи за всеки пиксел */
function raw(fill: (group: number, i: number) => number): RawSegmentation {
  const groups = new Uint8Array(7 * N);
  for (let g = 0; g < 7; g++) for (let i = 0; i < N; i++) groups[g * N + i] = fill(g, i);
  return { w: W, h: H, groups };
}
function masks(floor: (i: number) => number, wall: (i: number) => number): RoomMasks {
  const make = (f: (i: number) => number) => Uint8ClampedArray.from({ length: N }, (_, i) => f(i));
  const empty = () => new Uint8ClampedArray(N);
  return { width: W, height: H, floor: make(floor), wall: make(wall), door: empty(), front: empty(), block: empty(), smooth: empty() };
}

describe("килимът като под", () => {
  it("добавя килима към пода, когато под почти няма, а килимът е голям", () => {
    // долната половина: „килим“ 200, „под“ 40
    const out = rugAsFloor(raw((g, i) => (i >= 50 ? (g === 5 ? 200 : g === 0 ? 40 : 0) : g === 1 ? 220 : 0)));
    expect(out).not.toBeNull();
    expect(out!.groups[60]).toBe(200);
  });
  it("не пипа, когато подът е видим", () => {
    expect(rugAsFloor(raw((g, i) => (i >= 50 ? (g === 0 ? 200 : 0) : g === 5 ? 200 : 0)))).toBeNull();
  });
  it("не пипа малък килим", () => {
    expect(rugAsFloor(raw((g, i) => (i >= 95 && g === 5 ? 200 : g === 1 ? 200 : 0)))).toBeNull();
  });
});

describe("несигурно разпознаване", () => {
  it("сигурен под и стена: няма подсказка", () => {
    expect(doubtful(masks((i) => (i >= 50 ? 255 : 0), (i) => (i < 50 ? 255 : 0)), false)).toEqual([]);
  });
  it("подът по цвят или от килима е несигурен", () => {
    expect(doubtful(masks((i) => (i >= 50 ? 255 : 0), (i) => (i < 50 ? 255 : 0)), true)).toEqual(["floor"]);
  });
  it("много малък под е несигурен", () => {
    expect(doubtful(masks((i) => (i >= 96 ? 255 : 0), (i) => (i < 50 ? 255 : 0)), false)).toContain("floor");
  });
  it("стена с много меки пиксели е несигурна", () => {
    // 20 сигурни, 30 меки пиксела стена
    expect(doubtful(masks((i) => (i >= 50 ? 255 : 0), (i) => (i < 20 ? 255 : i < 50 ? 100 : 0)), false)).toEqual(["wall"]);
  });
});
