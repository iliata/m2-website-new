import { describe, expect, it } from "vitest";
import { fixturePlace, widthFromName } from "./fixture-place";
import { wallObjects, type RoomMasks } from "./image-ops";
import { MAX_BLOCKED, MIN_WALL, anchorOf, bestSpot, clash, cover, itemShape, nearestSpot, overlaps, placeLayer, placeScene, spots, stepSpot, takenOf, type OwnLike } from "./placement";
import { makeCamera, project } from "./room-geometry";
import type { Cutout } from "./studio-types";

const W = 1600, H = 1200;
const camera = makeCamera(W, H, 0.17);

/** Стая със стена срещу камерата на 4 м: основата на стената е хоризонтална права в снимката */
type Masks = Record<"floor" | "wall" | "door" | "block", Uint8ClampedArray>;
function room(paint?: (masks: Masks, baseY: number) => void): OwnLike & { masks: Masks } {
  const base = project(camera, 0, 0, 4000)!;
  const baseY = Math.round(base[1]);
  const masks = { floor: new Uint8ClampedArray(W * H), wall: new Uint8ClampedArray(W * H), door: new Uint8ClampedArray(W * H), block: new Uint8ClampedArray(W * H) };
  for (let y = 0; y < H; y++) (y < baseY ? masks.wall : masks.floor).fill(255, y * W, (y + 1) * W);
  paint?.(masks, baseY);
  return { pixels: { width: W, height: H }, camera, scale: 1, lines: [{ x0: 0, x1: W, a: baseY, b: 0 }], masks };
}

const rect = (mask: Uint8ClampedArray, x0: number, y0: number, x1: number, y1: number, value = 255) => {
  for (let y = Math.max(0, y0); y < Math.min(H, y1); y++) mask.fill(value, y * W + Math.max(0, x0), y * W + Math.min(W, x1));
};

/** Прозорец в средата на стената: и в „забраненото“, и извън стената */
const withWindow = () => room((m) => {
  rect(m.block, 650, 150, 950, 520);
  rect(m.wall, 650, 150, 950, 520, 0);
});

const door = itemShape("door", 0.45);

describe("място за врата върху своя снимка", () => {
  it("вратата стъпва на линията под–стена, висока е 2 м и е с правилните пропорции", () => {
    const scene = placeScene(room());
    const list = spots(scene, door);
    expect(list.length).toBeGreaterThan(20);
    const spot = bestSpot(list)!;
    const [tl, tr, br, bl] = spot.quad;
    const baseY = project(camera, 0, 0, 4000)![1], topY = project(camera, 0, 2000, 4000)![1];
    expect(Math.abs(bl[1] - baseY)).toBeLessThan(1.5);
    expect(Math.abs(br[1] - baseY)).toBeLessThan(1.5);
    expect(Math.abs(tl[1] - topY)).toBeLessThan(1.5);
    // стена срещу камерата: ширина ÷ височина е като на снимката на вратата
    expect((br[0] - bl[0]) / (bl[1] - tl[1])).toBeCloseTo(0.45, 1);
    expect(tr[0]).toBeGreaterThan(tl[0]);
    // най-доброто място е към средата
    expect(Math.abs(anchorOf(spot.quad)[0] - W / 2)).toBeLessThan(W * 0.2);
  });

  it("на коса стена далечният ръб на вратата е по-къс, а отвесните ръбове остават почти отвесни", () => {
    const own = room();
    // основата на стената се отдалечава надясно
    const left = project(camera, -2500, 0, 3000)!, right = project(camera, 2500, 0, 6500)!;
    const b = (right[1] - left[1]) / (right[0] - left[0]);
    own.lines = [{ x0: left[0], x1: right[0], a: left[1] - b * left[0], b }];
    own.masks.wall.fill(255);
    own.masks.floor.fill(0);
    for (let x = 0; x < W; x++) for (let y = Math.max(0, Math.round(left[1] + b * (x - left[0]))); y < H; y++) { own.masks.floor[y * W + x] = 255; own.masks.wall[y * W + x] = 0; }
    const list = spots(placeScene(own), door);
    expect(list.length).toBeGreaterThan(5);
    for (const { quad: [tl, tr, br, bl] } of list) {
      const near = bl[1] - tl[1], far = br[1] - tr[1];
      expect(far).toBeLessThan(near);
      // камерата гледа леко надолу, затова отвесните ръбове се събират съвсем малко към долу, но остават почти отвесни
      expect(Math.abs(tl[0] - bl[0])).toBeLessThan(near * 0.14);
      expect(Math.abs(tr[0] - br[0])).toBeLessThan(far * 0.14);
    }
    // по-далеч по стената вратата е по-малка
    const sorted = [...list].sort((p, q) => p.s - q.s);
    const height = (q: (typeof sorted)[number]["quad"]) => q[3][1] - q[0][1];
    expect(height(sorted[sorted.length - 1].quad)).toBeLessThan(height(sorted[0].quad) * 0.9);
  });

  it("никога не е върху прозорец или завеса и прескача прозореца при местене", () => {
    const scene = placeScene(withWindow());
    const list = spots(scene, door);
    expect(list.length).toBeGreaterThan(4);
    for (const spot of list) {
      expect(cover(scene.masks.block, W, H, spot.quad).on).toBeLessThanOrEqual(MAX_BLOCKED);
      expect(cover(scene.masks.wall, W, H, spot.quad).on).toBeGreaterThanOrEqual(MIN_WALL);
    }
    // дърпане към средата на прозореца: вратата остава до него, не върху него
    const dragged = nearestSpot(list, [800, 900])!;
    expect(cover(scene.masks.block, W, H, dragged.quad).on).toBeLessThanOrEqual(MAX_BLOCKED);
    const a = anchorOf(dragged.quad)[0];
    expect(a < 650 || a > 950).toBe(true);
    // със стрелките се стига от едната страна на прозореца до другата, без да се стъпва върху него
    let at = nearestSpot(list, [0, 900])!;
    const seen = new Set<number>();
    for (let i = 0; i < 400; i++) {
      seen.add(Math.round(anchorOf(at.quad)[0]));
      expect(cover(scene.masks.block, W, H, at.quad).on).toBeLessThanOrEqual(MAX_BLOCKED);
      const next = stepSpot(list, anchorOf(at.quad), 1)!;
      if (next === at) break;
      at = next;
    }
    expect(Math.max(...seen)).toBeGreaterThan(950);
  });

  it("без свободна стена няма място: цялата стена е прозорец, мебел пред основата или няма стена", () => {
    const glass = room((m, baseY) => {
      rect(m.block, 0, 0, W, baseY);
      rect(m.wall, 0, 0, W, baseY, 0);
    });
    expect(spots(placeScene(glass), door)).toEqual([]);
    // диван пред цялата основа на стената: линията под–стена не се вижда
    const sofa = room((m, baseY) => {
      rect(m.wall, 0, baseY - 260, W, baseY, 0);
      rect(m.floor, 0, baseY, W, baseY + 200, 0);
    });
    expect(spots(placeScene(sofa), door)).toEqual([]);
    const none = room();
    none.lines = [];
    expect(spots(placeScene(none), door)).toEqual([]);
    const cutout: Cutout = { src: "", ratio: 0.45, pad: 0.08 };
    expect(placeLayer(placeScene(none), "door", cutout)).toBeNull();
  });

  it("вратата от снимката се сменя на място, а другаде новата врата не я застъпва", () => {
    const base = project(camera, 0, 0, 4000)![1], top = project(camera, 0, 2000, 4000)![1];
    const own = room((m) => {
      rect(m.door, 300, Math.round(top), 300 + Math.round((base - top) * 0.45), Math.round(base));
      rect(m.wall, 300, Math.round(top), 300 + Math.round((base - top) * 0.45), Math.round(base), 0);
    });
    const scene = placeScene(own);
    const list = spots(scene, door);
    const best = bestSpot(list)!;
    expect(best.replace).toBe(true);
    expect(cover(scene.masks.door, W, H, best.quad).on).toBeGreaterThan(0.75);
    for (const spot of list.filter((s) => !s.replace)) expect(cover(scene.masks.door, W, H, spot.quad).on).toBeLessThanOrEqual(0.03);
  });
});

describe("място за санитария върху своя снимка", () => {
  it("умивалникът виси на стената, тоалетната стъпва на пода, двете са пред свободна стена", () => {
    const scene = placeScene(withWindow());
    const basin = itemShape("basin", 1.6, { mount: "wall", widthMm: 600, topMm: 870, outMm: 230 });
    const toilet = itemShape("toilet", 0.9, { mount: "floor", heightMm: 420, outMm: 300 });
    expect(basin.bottomMm).toBeGreaterThan(300);
    expect(toilet.bottomMm).toBe(0);
    const b = bestSpot(spots(scene, basin))!, t = bestSpot(spots(scene, toilet))!;
    const baseY = project(camera, 0, 0, 4000)![1];
    // умивалникът е над линията под–стена, тоалетната стъпва малко пред нея (по-ниско в снимката)
    expect(b.quad[3][1]).toBeLessThan(baseY - 40);
    expect(t.quad[3][1]).toBeGreaterThan(baseY);
    expect(t.quad[3][1]).toBeLessThan(baseY + 80);
    for (const spot of [...spots(scene, basin), ...spots(scene, toilet)]) expect(cover(scene.masks.block, W, H, spot.quad).on).toBeLessThanOrEqual(MAX_BLOCKED);
    // по-далечната стена → по-малък предмет
    const farCamera = placeScene({ ...room(), scale: 1 });
    const nearSpot = bestSpot(spots(farCamera, toilet))!;
    const far = room();
    const farBase = project(camera, 0, 0, 7000)!;
    far.lines = [{ x0: 0, x1: W, a: farBase[1], b: 0 }];
    far.masks.wall.fill(255);
    far.masks.floor.fill(0);
    rect(far.masks.floor, 0, Math.round(farBase[1]), W, H);
    rect(far.masks.wall, 0, Math.round(farBase[1]), W, H, 0);
    const farSpot = bestSpot(spots(placeScene(far), toilet))!;
    expect(farSpot.quad[1][0] - farSpot.quad[0][0]).toBeLessThan((nearSpot.quad[1][0] - nearSpot.quad[0][0]) * 0.75);
  });

  it("вторият предмет не застава върху първия", () => {
    const scene = placeScene(room());
    const cutout: Cutout = { src: "", ratio: 1.6, zone: "basin", pad: 0.08 };
    const first = placeLayer(scene, "fixture", cutout)!;
    const second = placeLayer(scene, "fixture", cutout, 1, undefined, [takenOf("fixture", cutout, first.quad)])!;
    expect(overlaps(first.quad, second.quad)).toBe(false);
    expect(clash(takenOf("fixture", cutout, first.quad), takenOf("fixture", cutout, second.quad))).toBe(false);
  });

  it("тоалетна не застава под умивалника, огледало може над него; при местене също", () => {
    const scene = placeScene(room());
    const basin: Cutout = { src: "", ratio: 1.6, zone: "basin", pad: 0.08 };
    const toilet: Cutout = { src: "", ratio: 1.2, zone: "toilet", pad: 0.08, place: { mount: "wall", heightMm: 400, topMm: 430, outMm: 270 } };
    const mirror: Cutout = { src: "", ratio: 1, pad: 0.08, place: { mount: "wall", widthMm: 600, topMm: 1900, outMm: 20 } };
    const b = placeLayer(scene, "fixture", basin)!;
    const taken = [takenOf("fixture", basin, b.quad)];
    // посетителят дърпа тоалетната точно под умивалника: тя застава до него, не под него
    const t = placeLayer(scene, "fixture", toilet, 1, anchorOf(b.quad), taken)!;
    const [bx0, , bx1] = [Math.min(b.quad[0][0], b.quad[3][0]), 0, Math.max(b.quad[1][0], b.quad[2][0])];
    const [tx0, tx1] = [Math.min(t.quad[0][0], t.quad[3][0]), Math.max(t.quad[1][0], t.quad[2][0])];
    expect(tx1 <= bx0 || tx0 >= bx1).toBe(true);
    // огледалото може да е точно над умивалника
    const m = placeLayer(scene, "fixture", mirror, 1, anchorOf(b.quad), taken)!;
    expect(Math.abs(anchorOf(m.quad)[0] - anchorOf(b.quad)[0])).toBeLessThan(40);
    expect(clash(takenOf("fixture", mirror, m.quad), taken[0])).toBe(false);
  });

  it("когато стената се напълни, следващият предмет не се слага", () => {
    const scene = placeScene(room());
    const wide: Cutout = { src: "", ratio: 1.6, zone: "basin", pad: 0.08, place: { mount: "wall", widthMm: 1200, topMm: 870, outMm: 230 } };
    const taken: ReturnType<typeof takenOf>[] = [];
    let placed = 0;
    for (let i = 0; i < 30; i++) {
      const spot = placeLayer(scene, "fixture", wide, 1, undefined, taken);
      if (!spot) break;
      for (const other of taken) expect(clash(takenOf("fixture", wide, spot.quad), other)).toBe(false);
      taken.push(takenOf("fixture", wide, spot.quad));
      placed++;
    }
    expect(placed).toBeGreaterThan(0);
    expect(placed).toBeLessThan(30);
    expect(placeLayer(scene, "fixture", wide, 1, undefined, taken)).toBeNull();
  });

  it("стоежът и ширината идват от вида и от името на продукта", () => {
    expect(widthFromName("ROCA ONA умивалник 80*46, бял мат", 350, 1400)).toBe(800);
    expect(widthFromName("ONA УМИВАЛНИК ЗА СТЕНЕН МОНТАЖ 550/460/160", 350, 1400)).toBe(550);
    expect(widthFromName("ROCA LUNA огледало ф 550 A812193000", 300, 1800)).toBe(550);
    expect(widthFromName("GEBERIT УМИВАЛНИК 55см. 500.302.01.1", 350, 1400)).toBe(550);
    expect(widthFromName("TESI AQUABLADE КОНЗОЛНА ТОАЛЕТНА ЧИНИЯ T007901", 300, 700)).toBeUndefined();
    expect(fixturePlace("cat-347", "TESI конзолна тоалетна чиния", 1.26).mount).toBe("wall");
    expect(fixturePlace("cat-337", "ROCA Стоящо биде, долепено до стената", 0.95).mount).toBe("floor");
    expect(fixturePlace("cat-347", "моноблок с казанче", 0.6)).toMatchObject({ mount: "floor", heightMm: 800 });
    expect(fixturePlace("cat-338", "ROCA вана 170*75 правоъгълна", 2.3)).toMatchObject({ mount: "floor", widthMm: 1700 });
    expect(fixturePlace("cat-342", "ROCA LUNA Кръгло огледало ф60", 1).mount).toBe("wall");
    expect(fixturePlace("cat-348", "умивалник", 1.8)).toMatchObject({ mount: "wall", widthMm: 600, topMm: 870 });
  });
});

describe("предметите по стената", () => {
  const photo = (objects: [number, number, number, number, [number, number, number]][]) => {
    const w = 400, h = 300, n = w * h;
    const data = new Uint8ClampedArray(n * 4);
    for (let i = 0; i < n; i++) data.set([200, 196, 188, 255], i * 4);
    const empty = () => new Uint8ClampedArray(n);
    const masks: RoomMasks = { width: w, height: h, floor: empty(), wall: empty(), door: empty(), front: empty(), block: empty(), smooth: empty() };
    for (let y = 0; y < h; y++) (y < 220 ? masks.wall : masks.floor).fill(255, y * w, (y + 1) * w);
    for (const [x0, y0, x1, y1, colour] of objects)
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) data.set(colour, (y * w + x) * 4);
    return { masks, pixels: { width: w, height: h, data } };
  };

  it("сиянието на светеща лампа е гладко кръгово петно, макар старото да е на петна", () => {
    // крушка, тъмно рамо под нея и сияние, което върху снимката е на петна (шарка на стената, стъкло)
    const { masks, pixels } = photo([[196, 108, 204, 140, [60, 45, 30]]]);
    const { data } = pixels, w = 400;
    // стената под лампата е по-тъмна (вечер): крушката е много по-светла от нея
    for (let i = 0; i < 400 * 220; i++) if (!(data[i * 4] === 60 && data[i * 4 + 1] === 45)) data.set([120, 114, 104], i * 4);
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const blotch = new Float32Array(70 * 50).map(() => 0.75 + 0.5 * rnd());
    for (let y = 40; y < 160; y++)
      for (let x = 140; x < 260; x++) {
        const r = Math.hypot(x - 200, y - 100), i = (y * w + x) * 4;
        if (r < 4) { data.set([255, 244, 214], i); continue; }
        if (y >= 108 && y < 140 && x >= 196 && x < 204) continue;
        const k = 1 + (1.3 / (1 + (r / 14) ** 2)) * blotch[Math.floor(y / 6) * 70 + Math.floor(x / 6)];
        data.set([Math.min(255, 120 * k * 1.04), Math.min(255, 114 * k), Math.min(255, 104 * k * 0.9)], i);
      }
    // моделът е видял лампата като предмет (дупка в стената)
    for (let y = 85; y < 142; y++) for (let x = 185; x < 215; x++) if (Math.hypot(x - 200, y - 100) < 14 || (y > 104 && x > 193 && x < 207)) masks.wall[y * w + x] = 0;
    wallObjects(masks, pixels);
    expect(masks.glow).toBeDefined();
    const g = masks.glow!;
    const at = (x: number, y: number) => g[(Math.round(y) * w + Math.round(x)) * 4 + 1];
    // без петна: всяка точка е почти като средното на съседите си
    let rough = 0;
    for (let y = 51; y < 150; y++)
      for (let x = 151; x < 250; x++) {
        let sum = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) sum += at(x + dx, y + dy);
        rough = Math.max(rough, Math.abs(at(x, y) - sum / 9));
      }
    expect(rough).toBeLessThanOrEqual(4);
    // навън по всяка посока само отслабва (без пръстени), докато стигне нула
    for (const a of [0, 45, 90, 135, 180, 225, 315]) {
      let last = Infinity;
      for (let r = 10; r <= 60; r += 2) {
        const v = at(200 + r * Math.cos((a * Math.PI) / 180), 100 - r * Math.sin((a * Math.PI) / 180));
        expect(v).toBeLessThanOrEqual(last + 1);
        last = v;
      }
      expect(last).toBeLessThan(8);
    }
    const ring = (r: number) => [0, 90, 180].map((a) => at(200 + r * Math.cos((a * Math.PI) / 180), 100 - r * Math.sin((a * Math.PI) / 180)));
    expect(ring(8)[0]).toBeGreaterThan(40);
    // топла светлина: червеното е повече от синьото
    expect(g[(100 * w + 214) * 4]).toBeGreaterThan(g[(100 * w + 214) * 4 + 2]);
    // без стъкло (само сияние на петна) няма абажур: стената около крушката е изцяло нова
    let partial = 0;
    for (let a = 0; a < 360; a += 15) {
      const x = Math.round(200 + 24 * Math.cos((a * Math.PI) / 180)), y = Math.round(100 - 24 * Math.sin((a * Math.PI) / 180));
      if (masks.wall[y * w + x] < 250 && !(y >= 104 && x >= 193 && x < 207)) partial++;
    }
    expect(partial).toBeLessThanOrEqual(2);
  });

  it("стъкленият абажур около крушката остава отпред, полупрозрачен; стената извън него е изцяло нова", () => {
    const { masks, pixels } = photo([[196, 122, 204, 150, [60, 45, 30]]]);
    const { data } = pixels, w = 400;
    for (let i = 0; i < 400 * 220; i++) if (!(data[i * 4] === 60 && data[i * 4 + 1] === 45)) data.set([120, 114, 104], i * 4);
    for (let y = 40; y < 170; y++)
      for (let x = 130; x < 270; x++) {
        const r = Math.hypot(x - 200, y - 100), i = (y * w + x) * 4;
        if (y >= 122 && y < 150 && x >= 196 && x < 204) continue;
        if (r < 4) { data.set([255, 244, 214], i); continue; }
        // гладко сияние върху стената
        let k = 1 + 0.6 / (1 + (r / 16) ** 2);
        // кълбо от гравирано стъкло (радиус 22): по-светло и с ситна шарка
        if (r < 22) k *= 1.12 + 0.15 * Math.sin(x * 1.7) * Math.sin(y * 1.3);
        data.set([Math.min(255, 120 * k * 1.04), Math.min(255, 114 * k), Math.min(255, 104 * k * 0.9)], i);
      }
    for (let y = 75; y < 152; y++) for (let x = 175; x < 225; x++) if (Math.hypot(x - 200, y - 100) < 24 || (y > 118 && x > 193 && x < 207)) masks.wall[y * w + x] = 0;
    wallObjects(masks, pixels);
    expect(masks.glow).toBeDefined();
    const ring = (r: number) => {
      const v: number[] = [];
      for (let a = 0; a < 360; a += 10) {
        const x = Math.round(200 + r * Math.cos((a * Math.PI) / 180)), y = Math.round(100 - r * Math.sin((a * Math.PI) / 180));
        if (y >= 118 && x >= 190 && x < 210) continue;
        v.push(masks.wall[y * w + x]);
      }
      return v;
    };
    // в стъклото: смес (нито стара снимка, нито изцяло нова стена)
    for (const r of [10, 15]) for (const v of ring(r)) { expect(v).toBeLessThan(220); expect(v).toBeGreaterThan(10); }
    // извън абажура: изцяло нова стена
    for (const v of ring(38)) expect(v).toBe(255);
  });

  it("тъмен предмет остава остър отпред, а стената около него се покрива изцяло", () => {
    const { masks, pixels } = photo([[150, 80, 166, 100, [60, 40, 30]]]);
    const found = wallObjects(masks, pixels);
    expect(found.length).toBe(1);
    expect(found[0].erased).toBe(false);
    const at = (x: number, y: number) => masks.wall[y * 400 + x];
    expect(at(158, 90)).toBe(0);
    expect(at(151, 81)).toBe(0);
    expect(at(146, 90)).toBe(255);
    expect(at(170, 90)).toBe(255);
    expect(at(158, 76)).toBe(255);
    // предметът не е „мебел“: врата, сложена на същото място, го закрива
    expect(masks.front[90 * 400 + 158]).toBe(0);
  });

  it("слабо различим предмет (бял ключ на светла стена) се покрива без следа; сянка и голямо петно не се пипат", () => {
    const { masks, pixels } = photo([[250, 90, 266, 106, [166, 168, 174]]]);
    const found = wallObjects(masks, pixels);
    expect(found.length).toBe(1);
    expect(found[0].erased).toBe(true);
    expect(masks.wall[98 * 400 + 258]).toBe(255);
    expect(masks.smooth[98 * 400 + 258]).toBe(255);
    expect(masks.smooth[98 * 400 + 200]).toBe(0);
    // голямо тъмно петно (сянка или мебел, която моделът е взел за стена) не е „предмет“
    const big = photo([[40, 20, 240, 200, [120, 116, 110]]]);
    expect(wallObjects(big.masks, big.pixels)).toEqual([]);
    expect(big.masks.wall[100 * 400 + 100]).toBe(255);
  });
});
