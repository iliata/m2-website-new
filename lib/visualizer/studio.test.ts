import { describe, expect, it } from "vitest";
import { apply } from "./homography";
import { baseLines, coverage, fit, floorWallBoundary, maskTop, wallColumns } from "./image-ops";
import { packMasks, unpackMasks } from "./projects";
import {
  cameraFromHorizon, facesFromLines, floorPxToMm, horizonY, makeCamera, project, quadFromMask, quadPxToMm, quadPxToUnit, rotatePlane, scalePlane,
} from "./room-geometry";
import {
  applyMaterial, buildItems, containQuad, defaultQuad, keepInside, layerQuad, moveQuad, quadBox, scaleQuad, sceneSurfaces, tileTexMm, zoneQuad, type SceneLike,
} from "./studio-items";
import type { Corners, StudioLayer, StudioMaterial } from "./studio-types";
import { contentBox, cutoutCheck, decoration, flatCheck, jointDepth, sizeFromName, type Rgb } from "./tryable-rules";

const near = (a: number, b: number, tolerance = 1e-6) => expect(Math.abs(a - b)).toBeLessThan(tolerance);

describe("камерата и подът", () => {
  const camera = makeCamera(1600, 1200, 0.2);
  it("точка от пода се връща в същите милиметри", () => {
    const m = floorPxToMm(camera);
    for (const [X, Z] of [[0, 2500], [-900, 4000], [1300, 1800]]) {
      const px = project(camera, X, 0, Z)!;
      const [x, z] = apply(m, px);
      near(x, X, 1e-3);
      near(z, Z, 1e-3);
    }
  });
  it("хоризонтът определя наклона и обратно", () => {
    const again = cameraFromHorizon(1600, 1200, horizonY(camera));
    near(again.pitch, camera.pitch);
  });
  it("по-висока точка е по-нагоре в снимката, а зад камерата няма", () => {
    expect(project(camera, 0, 2000, 3000)![1]).toBeLessThan(project(camera, 0, 0, 3000)![1]);
    expect(project(camera, 0, 0, -500)).toBeNull();
  });
  it("завъртането на 90° разменя осите, мащабът дели милиметрите", () => {
    const m = floorPxToMm(camera);
    const px = project(camera, 400, 0, 3000)!;
    const [x, y] = apply(rotatePlane(m, 90), px);
    near(x, 3000, 1e-3);
    near(y, -400, 1e-3);
    near(apply(scalePlane(m, 2), px)[0], 200, 1e-3);
  });
  it("стена от права по основата: началото е на пода, а нагоре са милиметри", () => {
    const a = project(camera, -1000, 0, 4000)!, b = project(camera, 1500, 0, 4000)!;
    const slope = (b[1] - a[1]) / (b[0] - a[0]);
    const [face] = facesFromLines(camera, [{ x0: a[0], x1: b[0], a: a[1] - slope * a[0], b: slope }]);
    expect(face).not.toBeNull();
    const top = project(camera, 0, 1000, 4000)!;
    const [s, t] = apply(face!.pxToMm, top);
    near(s, 1000, 1);
    near(Math.abs(t), 1000, 1);
    expect(facesFromLines(camera, [{ x0: 0, x1: 1600, a: 10, b: 0 }])[0]).toBeNull(); // над хоризонта
  });
});

describe("четириъгълници", () => {
  const quad: Corners = [[100, 50], [500, 80], [520, 400], [90, 380]];
  it("ъглите отиват в единичния квадрат и в размера в мм", () => {
    const unit = quadPxToUnit(quad);
    near(apply(unit, quad[2])[0], 1, 1e-6);
    near(apply(unit, quad[2])[1], 1, 1e-6);
    const mm = quadPxToMm(quad, 800, 2000);
    const tl = apply(mm, quad[0]), br = apply(mm, quad[2]);
    near(Math.abs(br[0] - tl[0]), 800, 1e-3);
    near(Math.abs(br[1] - tl[1]), 2000, 1e-3);
  });
  it("четириъгълник от маска на врата", () => {
    const w = 200, h = 150, mask = new Uint8Array(w * h);
    for (let y = 30; y < 120; y++) for (let x = 80; x < 130; x++) mask[y * w + x] = 255;
    const found = quadFromMask(mask, w, h)!;
    expect(found).not.toBeNull();
    near(found[0][0], 80, 3);
    near(found[2][0], 130, 3);
    near(found[2][1], 120, 3);
    expect(quadFromMask(new Uint8Array(w * h), w, h)).toBeNull();
  });
  it("местене, мащаб около долния ръб и рамка", () => {
    const q: Corners = [[100, 100], [200, 100], [200, 300], [100, 300]];
    expect(moveQuad(q, 10, -5)[0]).toEqual([110, 95]);
    const big = scaleQuad(q, 2);
    expect(big[2]).toEqual([250, 300]);
    expect(big[0]).toEqual([50, -100]);
    expect(quadBox(q, [1000, 600])).toEqual({ left: 0.1, top: 100 / 600, width: 0.1, height: 200 / 600 });
    expect(keepInside(moveQuad(q, 5000, 0), [1000, 600])[0][0]).toBeLessThan(1000);
  });
  it("вписване в място: предметът не се разтяга и стъпва долу", () => {
    const slot = { quad: [[0, 0], [400, 0], [400, 300], [0, 300]] as Corners, widthMm: 800, heightMm: 600 };
    const tall = containQuad(slot, 0.5);
    near(tall[2][1], 300);
    near(tall[1][0] - tall[0][0], 150);
    near(tall[3][1] - tall[0][1], 300);
    const wide = containQuad(slot, 4);
    near(wide[1][0] - wide[0][0], 400);
    near(wide[3][1] - wide[0][1], 100);
    const basin = zoneQuad(slot, 2, "basin");
    expect(basin[0][1]).toBeGreaterThan(0);
    near((basin[1][0] - basin[0][0]) / (basin[3][1] - basin[0][1]), 2, 1e-6);
    const toilet = zoneQuad(slot, 0.8, "toilet");
    expect(toilet[2][1]).toBeGreaterThan(300);
  });
  it("мястото по подразбиране пази отношението на страните", () => {
    const q = defaultQuad([1600, 1200], "fixture", 3);
    near((q[1][0] - q[0][0]) / (q[3][1] - q[0][1]), 3, 1e-6);
    const d = defaultQuad([1600, 1200], "door", 0.45);
    near((d[1][0] - d[0][0]) / (d[3][1] - d[0][1]), 0.45, 1e-6);
  });
});

describe("слоевете", () => {
  const I: [number, number, number, number, number, number, number, number, number] = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const scene: SceneLike = {
    size: [1000, 600], gain: [1, 1, 1], hasFront: false,
    planes: [{ key: "floor", pxToMm: I, rotation: 90, pivot: [0, 0] }, { key: "wall0", pxToMm: I, rotation: 0, pivot: [0, 0] }, { key: "wall1", pxToMm: I, rotation: 0, pivot: [0, 0] }],
    slots: {
      door: { quad: [[10, 10], [60, 10], [60, 110], [10, 110]], widthMm: 800, heightMm: 2000, plane: "door" },
      basin: { quad: [[300, 200], [500, 200], [500, 350], [300, 350]], widthMm: 800, heightMm: 600 },
    },
  };
  const base = { name: "x", image: "", href: "/", code: "1" };
  const tile: StudioMaterial = { ...base, id: "t", tile: { src: "t.webp", widthMm: 600, heightMm: 1200, grout: [120, 120, 120], groutMm: 2.5 } };
  const door: StudioMaterial = { ...base, id: "d", cutout: { src: "d.webp", ratio: 0.45, pad: 0.08 } };
  const basin: StudioMaterial = { ...base, id: "b", cutout: { src: "b.webp", ratio: 2, zone: "basin", pad: 0.08 } };
  const bath: StudioMaterial = { ...base, id: "v", cutout: { src: "v.webp", ratio: 2.4, pad: 0.08 } };
  const layer = (surface: StudioLayer["surface"], material: StudioMaterial, extra: Partial<StudioLayer> = {}): StudioLayer => ({ id: `${surface}-${material.id}`, surface, material, ...extra });
  const images = new Map<string, TexImageSource>(["t.webp", "d.webp", "b.webp", "v.webp"].map((src) => [src, {} as TexImageSource]));

  it("кои повърхности има в стаята", () => {
    expect(sceneSurfaces(scene, false)).toEqual(["floor", "wall", "door", "fixture"]);
    expect(sceneSurfaces({ ...scene, slots: {} }, false)).toEqual(["floor", "wall"]);
    expect(sceneSurfaces({ ...scene, slots: {} }, true)).toEqual(["floor", "wall", "door", "fixture"]);
  });
  it("стената покрива всички стени, вратата и мивката отиват на местата си, редът е под → стени → врата → санитария", () => {
    const items = buildItems(scene, [layer("fixture", basin), layer("door", door), layer("wall", tile), layer("floor", tile)], images);
    expect(items.map((i) => i.type)).toEqual(["tile", "tile", "tile", "cutout", "cutout"]);
    expect(items.slice(0, 3).map((i) => (i.type === "tile" ? i.plane : ""))).toEqual(["floor", "wall0", "wall1"]);
    const d = items[3];
    expect(d.type === "cutout" && d.plane).toBe("door");
  });
  it("без снимка слоят не се рисува; санитария без място в стаята и без свое място не се рисува", () => {
    expect(buildItems(scene, [layer("floor", tile)], new Map())).toEqual([]);
    expect(layerQuad(scene, layer("fixture", bath))).toBeNull();
    expect(layerQuad(scene, layer("fixture", bath, { quad: [[0, 0], [10, 0], [10, 10], [0, 10]] }))).not.toBeNull();
  });
  it("предметите от стаята „преди“ стоят, докато мястото им е свободно", () => {
    const withKeep: SceneLike = { ...scene, before: {} as TexImageSource, keep: [{ zone: "basin", plane: "keep-basin" }] };
    expect(buildItems(withKeep, [], images).map((i) => i.type === "cutout" && i.plane)).toEqual(["keep-basin"]);
    expect(buildItems(withKeep, [layer("fixture", basin)], images).map((i) => i.type === "cutout" && i.plane)).toEqual([undefined]);
    expect(buildItems(withKeep, [layer("fixture", bath, { quad: [[0, 0], [10, 0], [10, 10], [0, 10]] })], images).length).toBe(2);
  });
  it("нов продукт сменя стария на същата повърхност; свободната санитария се добавя", () => {
    const make = (m: StudioMaterial, s: StudioLayer["surface"]) => () => layer(s, m);
    let list = applyMaterial([], "floor", tile, make(tile, "floor"));
    const other = { ...tile, id: "t2" };
    list = applyMaterial(list, "floor", other, make(other, "floor"));
    expect(list.map((l) => l.material.id)).toEqual(["t2"]);
    list = applyMaterial(list, "fixture", basin, make(basin, "fixture"));
    const basin2 = { ...basin, id: "b2" };
    list = applyMaterial(list, "fixture", basin2, make(basin2, "fixture"));
    expect(list.map((l) => l.material.id)).toEqual(["t2", "b2"]);
    list = applyMaterial(list, "fixture", bath, () => layer("fixture", bath, { quad: [[0, 0], [1, 0], [1, 1], [0, 1]] }));
    expect(list.length).toBe(3);
    list = applyMaterial(list, "fixture", basin, make(basin, "fixture"), list[2].id);
    expect(list[2].material.id).toBe("b");
    expect(list[2].quad).toBeDefined();
  });
  it("мострата покрива цяла плочка, цялата плочка покрива себе си", () => {
    expect(tileTexMm(600, 1200)).toEqual([600, 1200]);
    expect(tileTexMm(600, 1200, 1)).toEqual([1200, 1200]);
    expect(tileTexMm(600, 600, 2)).toEqual([1200, 600]);
    const [w, h] = tileTexMm(457, 1210, 0.5);
    expect(w).toBeGreaterThanOrEqual(457);
    expect(h).toBeGreaterThanOrEqual(1210);
  });
});

describe("маските", () => {
  it("покритие, горен ръб и вписване в размер", () => {
    const w = 40, h = 30, mask = new Uint8ClampedArray(w * h);
    for (let y = 20; y < 30; y++) for (let x = 0; x < w; x++) mask[y * w + x] = 255;
    near(coverage(mask), 1 / 3, 1e-6);
    expect(maskTop(mask, w, h)).toBe(20);
    expect(fit(3200, 2400, 1600)).toEqual([1600, 1200]);
    expect(fit(800, 600, 1600)).toEqual([800, 600]);
  });
  it("правата между пода и стената се намира и разделя стените по ъглите", () => {
    const W = 400, H = 300, floor = new Uint8ClampedArray(W * H), wall = new Uint8ClampedArray(W * H);
    const edge = (x: number) => (x < 200 ? 150 + (200 - x) * 0.3 : 150 + (x - 200) * 0.2);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) (y > edge(x) ? floor : wall)[y * W + x] = 255;
    const gray = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) gray[y * W + x] = y > edge(x) ? 0.3 : 0.8;
    const lines = baseLines(floorWallBoundary(floor, wall, W, H), gray, W, H, W, H);
    expect(lines.length).toBe(2);
    near(lines[0].b, -0.3, 0.05);
    near(lines[1].b, 0.2, 0.05);
    const corners = wallColumns(lines, W);
    expect(corners.length).toBe(1);
    near(corners[0].x, 200, 12);
  });
  it("трите маски се събират в една картинка и се връщат същите", () => {
    const floor = [0, 255, 10, 200], wall = [255, 0, 3, 4], front = [9, 8, 7, 6];
    const back = unpackMasks(packMasks(2, 2, floor, wall, front), 4);
    expect([...back.floor]).toEqual(floor);
    expect([...back.wall]).toEqual(wall);
    expect([...back.front]).toEqual(front);
  });
});

describe("автоматичната проверка на снимките", () => {
  const image = (w: number, h: number, paint: (x: number, y: number) => [number, number, number]): Rgb => {
    const data = new Uint8Array(w * h * 3);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set(paint(x, y), (y * w + x) * 3);
    return { width: w, height: h, data };
  };
  const noise = (x: number, y: number) => ((x * 37 + y * 91) % 7) - 3;

  it("размер от името", () => {
    expect(sizeFromName("Capri Ethos Litos 60/120 гранитогрес")).toEqual([600, 1200]);
    expect(sizeFromName("Roca Weekend 21.4/61 фаянс")).toEqual([214, 610]);
    expect(sizeFromName("Плочка 20x100")).toEqual([200, 1000]);
    expect(sizeFromName("Врата Sofia")).toBeNull();
  });
  it("кутията на предмета върху бял фон", () => {
    const img = image(100, 80, (x, y) => (x >= 20 && x < 70 && y >= 10 && y < 60 ? [120, 110, 100] : [255, 255, 255]));
    expect(contentBox(img)).toEqual({ x: 20, y: 10, w: 50, h: 50 });
    expect(contentBox(image(20, 20, () => [255, 255, 255]))).toBeNull();
  });
  it("равна плочка със съвпадащи страни минава; с грешни страни, със стая или с фуга — не", () => {
    const tile = image(128, 256, (x, y) => [180 + noise(x, y), 170 + noise(x, y), 160 + noise(x, y)]);
    expect(flatCheck(tile, 600 / 1200).ok).toBe(true);
    expect(flatCheck(tile, 1200 / 600).ok).toBe(true); // обърната
    expect(flatCheck(tile, 1).reason).toContain("отношението");
    expect(flatCheck(tile, null).ok).toBe(true); // като мостра
    const room = image(128, 128, (x, y) => (y < 60 ? [230, 230, 235] : x < 50 ? [60, 40, 30] : [150, 120, 90]));
    expect(flatCheck(room, 1).ok).toBe(false);
    const two = image(128, 128, (x, y) => (Math.abs(x - 64) < 1 ? [90, 90, 90] : [180 + noise(x, y), 170 + noise(x, y), 160]));
    expect(jointDepth(two)).toBeGreaterThan(9);
    expect(flatCheck(two, 1).ok).toBe(false);
  });
  it("надпис или кръгчета по края се хващат", () => {
    const marked = image(128, 128, (x, y) => (x > 114 && y > 20 && y < 100 && (x + y) % 3 === 0 ? [40, 40, 40] : [200, 195, 190]));
    expect(decoration(marked)).toBeGreaterThan(3);
    expect(flatCheck(marked, 1).ok).toBe(false);
  });
  it("врата отпред на бял фон се изрязва; в стая, дребна или бяла на бяло — не", () => {
    const door = image(200, 300, (x, y) => (x >= 50 && x < 150 && y >= 30 && y < 270 ? [150, 110, 70] : [255, 255, 255]));
    const found = cutoutCheck(door, "door");
    expect(found.ok).toBe(true);
    expect(found.box).toEqual({ x: 50, y: 30, w: 100, h: 240 });
    expect(found.alpha![150 * 200 + 100]).toBe(255);
    expect(found.alpha![5]).toBe(0);
    expect(cutoutCheck(image(200, 300, () => [180, 170, 160]), "door").reason).toContain("фонът");
    const wide = image(300, 200, (x, y) => (x >= 50 && x < 250 && y >= 50 && y < 150 ? [150, 110, 70] : [255, 255, 255]));
    expect(cutoutCheck(wide, "door").ok).toBe(false);
    expect(cutoutCheck(wide, "fixture").ok).toBe(true);
    const pale = image(200, 300, (x, y) => (x >= 50 && x < 150 && y >= 30 && y < 270 ? [248, 248, 248] : [255, 255, 255]));
    expect(cutoutCheck(pale, "door").ok).toBe(false);
    const two = image(300, 200, (x, y) => ((x >= 30 && x < 120 || x >= 180 && x < 270) && y >= 50 && y < 150 ? [90, 90, 90] : [255, 255, 255]));
    expect(cutoutCheck(two, "fixture").reason).toContain("няколко");
  });
});

describe("вратата върху своя снимка", () => {
  it("намира най-далечния край на пода в средата на снимката", async () => {
    const { farFloorPoint } = await import("./studio-scene");
    const W = 100, H = 80, floor = new Uint8Array(W * H);
    // подът започва от ред 50, а между колони 40 и 60 стига до ред 30
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (y >= 50 || (y >= 30 && x >= 40 && x < 60)) floor[y * W + x] = 255;
    const far = farFloorPoint(floor, W, H);
    expect(far).not.toBeNull();
    expect(far![1]).toBe(30);
    expect(far![0]).toBeGreaterThanOrEqual(40);
    expect(far![0]).toBeLessThan(60);
    expect(farFloorPoint(new Uint8Array(W * H), W, H)).toBeNull();
  });
});

describe("предмет на гладък фон", () => {
  it("отличава плоча, снимана в студио, от равна повърхност", async () => {
    const { backdrop } = await import("./tryable-rules");
    const W = 120, H = 120;
    const noise = (x: number, y: number) => ((x * 73856093) ^ (y * 19349663)) & 31;
    const make = (textured: (x: number, y: number) => boolean) => {
      const data = new Uint8Array(W * H * 3);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) data.fill(textured(x, y) ? 180 + noise(x, y) : 200, (y * W + x) * 3, (y * W + x) * 3 + 3);
      return { width: W, height: H, data };
    };
    expect(backdrop(make(() => true))).toBeLessThan(1.5);
    expect(backdrop(make(() => false))).toBeLessThan(1.5);
    expect(backdrop(make((x, y) => x > 36 && x < 84 && y > 30 && y < 100))).toBeGreaterThan(3);
  });
});
