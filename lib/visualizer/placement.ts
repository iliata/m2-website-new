/**
 * Къде може да застане врата или санитария върху снимка на посетителя и как изглежда там.
 *
 * Мястото е точка по основата на стена (правата, по която подът опира в стената). От нея и от преценката за камерата
 * следва четириъгълникът в снимката: вратата лежи в равнината на стената (отвесните ѝ ръбове следват отвесите в
 * снимката, горният и долният се събират по посоката на стената) и е висока 2 м; санитарията е изправена към
 * камерата, малко пред стената, и се смалява с разстоянието.
 *
 * Място е позволено само ако е върху свободна стена: не върху прозорец, завеса, друга врата или мебел, и долният
 * му край е на видимата линия между пода и стената. Изключение: вратата може да застане точно върху вратата, която
 * вече е на снимката (смяна). Ако няма нито едно позволено място, нищо не се слага и това се казва на посетителя.
 *
 * Чисти функции (тестове: placement.test.ts).
 */
import type { Pt } from "./homography";
import { floorPxToMm, facesFromLines, project, quadFromMask, type BaseLineLike, type Camera } from "./room-geometry";
import type { Corners, Cutout, FixturePlace } from "./studio-types";

export type PlaceKind = "door" | "basin" | "toilet" | "other";

/** Предметът в мм (приблизително, вж. fixture-place.ts) */
export interface ItemShape {
  kind: PlaceKind;
  widthMm: number;
  heightMm: number;
  /** долният ръб над пода */
  bottomMm: number;
  /** лежи в равнината на стената (врата); иначе е изправен към камерата пред стената */
  flat: boolean;
  /** колко пред стената е средата му */
  outMm: number;
  /** ширина ÷ височина на снимката му */
  ratio: number;
}

export const DOOR_HEIGHT_MM = 2000;

const DEFAULT_PLACE: Record<Exclude<PlaceKind, "door">, FixturePlace> = {
  basin: { mount: "wall", widthMm: 600, topMm: 870, outMm: 230 },
  toilet: { mount: "floor", heightMm: 420, outMm: 300 },
  other: { mount: "floor", heightMm: 850, outMm: 230 },
};

/** Размерът и стоежът на предмета; zoom е поправката на посетителя (1 = според преценката) */
export function itemShape(kind: PlaceKind, ratio: number, place?: FixturePlace, zoom = 1): ItemShape {
  if (kind === "door") return { kind, widthMm: DOOR_HEIGHT_MM * ratio * zoom, heightMm: DOOR_HEIGHT_MM * zoom, bottomMm: 0, flat: true, outMm: 0, ratio };
  const p = place ?? DEFAULT_PLACE[kind];
  const widthMm = (p.widthMm ?? (p.heightMm ?? 600) * ratio) * zoom, heightMm = widthMm / ratio;
  let bottomMm = p.mount === "wall" ? (p.topMm ?? heightMm) - heightMm : 0;
  // окачен предмет, който почти опира в пода, всъщност стои на него
  if (bottomMm < 120) bottomMm = 0;
  return { kind, widthMm, heightMm, bottomMm, flat: false, outMm: p.outMm, ratio };
}

export interface PlaceWall {
  /** началото на видимата основа върху пода (мм) и посоката ѝ */
  origin: Pt;
  direction: Pt;
  /** дължината на видимата основа, мм */
  length: number;
}

export interface PlaceMasks {
  floor: ArrayLike<number>;
  wall: ArrayLike<number>;
  door: ArrayLike<number>;
  block: ArrayLike<number>;
}

export interface PlaceScene {
  width: number;
  height: number;
  camera: Camera;
  /** мащабът, избран от посетителя за шарките (1 = според преценката за камерата) */
  scale: number;
  walls: PlaceWall[];
  masks: PlaceMasks;
  /** вратата, която вече е на снимката */
  door: Corners | null;
}

export interface Spot {
  /** номерът на стената; −1 = върху вратата от снимката */
  wall: number;
  /** мястото по основата на стената, мм */
  s: number;
  quad: Corners;
  replace?: boolean;
  score: number;
}

/** Какво трябва от своята снимка (подмножество на OwnState, за да се тества без браузър) */
export interface OwnLike {
  pixels: { width: number; height: number };
  camera: Camera;
  scale: number;
  lines?: BaseLineLike[];
  masks: PlaceMasks;
}

export function placeScene(own: OwnLike): PlaceScene {
  const { width, height } = own.pixels;
  const m = floorPxToMm(own.camera);
  const ground = (x: number, y: number): Pt => {
    const w = m[6] * x + m[7] * y + m[8];
    return [(m[0] * x + m[1] * y + m[2]) / w, (m[3] * x + m[4] * y + m[5]) / w];
  };
  const lines = own.lines ?? [];
  const walls: PlaceWall[] = [];
  facesFromLines(own.camera, lines).forEach((face, i) => {
    if (!face) return;
    const line = lines[i];
    const end = ground(line.x1, line.a + line.b * line.x1);
    walls.push({ origin: face.origin, direction: face.direction, length: Math.hypot(end[0] - face.origin[0], end[1] - face.origin[1]) });
  });
  return { width, height, camera: own.camera, scale: own.scale, walls, masks: own.masks, door: quadFromMask(own.masks.door as Uint8ClampedArray, width, height) };
}

const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** Каква част от четириъгълника е в кадъра (inside) и каква част от видимото е върху маската (on) */
export function cover(mask: ArrayLike<number>, W: number, H: number, quad: Corners, also?: ArrayLike<number>): { on: number; inside: number } {
  const nx = 9, ny = 15;
  let on = 0, inside = 0;
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const u = (i + 0.5) / nx, v = (j + 0.5) / ny;
      const [x, y] = lerp(lerp(quad[0], quad[1], u), lerp(quad[3], quad[2], u), v);
      const xi = Math.round(x), yi = Math.round(y);
      if (xi < 0 || yi < 0 || xi >= W || yi >= H) continue;
      inside++;
      const k = yi * W + xi;
      if (mask[k] >= 128 || (also && also[k] >= 128)) on++;
    }
  return { on: inside ? on / inside : 0, inside: inside / (nx * ny) };
}

const at = (mask: ArrayLike<number>, W: number, H: number, x: number, y: number) => {
  const xi = Math.round(x), yi = Math.round(y);
  return xi >= 0 && yi >= 0 && xi < W && yi < H && mask[yi * W + xi] >= 128;
};

/** Точно под долния ръб трябва да се вижда под: предметът стъпва на видимата линия, не зад мебел */
function onFloor(scene: PlaceScene, quad: Corners, need = 5): boolean {
  const { width: W, height: H, masks } = scene;
  const h = (quad[3][1] - quad[0][1] + quad[2][1] - quad[1][1]) / 2;
  let hits = 0;
  for (let i = 0; i < 7; i++) {
    const [x, y] = lerp(quad[3], quad[2], 0.08 + (0.84 * i) / 6);
    if (at(masks.floor, W, H, x, y + Math.max(3, 0.03 * h)) || at(masks.floor, W, H, x, y + Math.max(6, 0.07 * h))) hits++;
  }
  return hits >= need;
}

/** Нормалата на стената, която сочи към камерата (камерата е над точката 0, 0 на пода) */
function towardCamera(wall: PlaceWall, s: number): Pt {
  const [dx, dz] = wall.direction;
  const bx = wall.origin[0] + s * dx, bz = wall.origin[1] + s * dz;
  return -dz * -bx + dx * -bz >= 0 ? [-dz, dx] : [dz, -dx];
}

/** Четириъгълникът на предмета в снимката, когато стои на s мм по основата на стената; null, ако е зад камерата */
export function quadAt(scene: PlaceScene, wall: PlaceWall, s: number, shape: ItemShape): Corners | null {
  const k = scene.scale;
  const [dx, dz] = wall.direction;
  const [nx, nz] = towardCamera(wall, s);
  const bx = wall.origin[0] + s * dx + nx * shape.outMm * k, bz = wall.origin[1] + s * dz + nz * shape.outMm * k;
  const [ax, az] = shape.flat ? [dx, dz] : [1, 0];
  const half = (shape.widthMm * k) / 2, y0 = shape.bottomMm * k, y1 = (shape.bottomMm + shape.heightMm) * k;
  const tl = project(scene.camera, bx - ax * half, y1, bz - az * half), tr = project(scene.camera, bx + ax * half, y1, bz + az * half);
  const br = project(scene.camera, bx + ax * half, y0, bz + az * half), bl = project(scene.camera, bx - ax * half, y0, bz - az * half);
  if (!tl || !tr || !br || !bl) return null;
  return tl[0] <= tr[0] ? [tl, tr, br, bl] : [tr, tl, bl, br];
}

/** Точката, за която се хваща предметът при местене: средата на долния ръб */
export const anchorOf = (quad: Corners): Pt => [(quad[2][0] + quad[3][0]) / 2, (quad[2][1] + quad[3][1]) / 2];

const size = (quad: Corners) => ({
  w: (quad[1][0] - quad[0][0] + quad[2][0] - quad[3][0]) / 2,
  h: (quad[3][1] - quad[0][1] + quad[2][1] - quad[1][1]) / 2,
});

/** Най-много толкова от мястото може да е върху прозорец или завеса, и толкова върху друга врата */
export const MAX_BLOCKED = 0.02;
export const MAX_ON_DOOR = 0.03;
/** Поне толкова от вратата трябва да е върху свободна стена */
export const MIN_WALL = 0.86;

function allowed(scene: PlaceScene, wall: PlaceWall, s: number, shape: ItemShape, quad: Corners): number | null {
  const { width: W, height: H, masks } = scene;
  const { w, h } = size(quad);
  const xs = quad.map((p) => p[0]);
  if (Math.min(...xs) < 0 || Math.max(...xs) > W || quad[2][1] > H + 1 || quad[3][1] > H + 1) return null;
  if (cover(masks.block, W, H, quad).on > MAX_BLOCKED || cover(masks.door, W, H, quad).on > MAX_ON_DOOR) return null;
  if (shape.flat) {
    // твърде далеч, твърде близо или стената е почти успоредна на погледа (вратата би била тясна ивица)
    if (h < 0.1 * H || h > 1.35 * H || w < h * shape.ratio * 0.22) return null;
    const on = cover(masks.wall, W, H, quad);
    if (on.inside < 0.7 || on.on < MIN_WALL || !onFloor(scene, quad)) return null;
    return on.on;
  }
  if (h < 0.025 * H || Math.min(quad[0][1], quad[1][1]) < 0) return null;
  const on = cover(masks.wall, W, H, quad, masks.floor);
  if (on.on < 0.9) return null;
  // зад предмета трябва да има стена: три точки върху самата стена, на височината на предмета (или малко над него)
  const k = scene.scale;
  const up = shape.bottomMm > 0 ? shape.bottomMm + shape.heightMm / 2 : shape.heightMm + 120;
  for (const t of [-0.3, 0, 0.3]) {
    const d = s + t * shape.widthMm * k;
    const p = project(scene.camera, wall.origin[0] + d * wall.direction[0], up * k, wall.origin[1] + d * wall.direction[1]);
    if (!p || !at(masks.wall, W, H, p[0], p[1])) return null;
  }
  if (shape.bottomMm === 0 && !onFloor(scene, quad, 4)) return null;
  return on.on;
}

/** Вратата от снимката като място за новата врата: цяла в кадъра, стъпила на пода и с пропорции на врата */
function replaceSpot(scene: PlaceScene): Spot | null {
  const q = scene.door;
  if (!q) return null;
  const { width: W, height: H } = scene;
  const m = 0.01 * Math.max(W, H);
  if (q.some(([x, y]) => x < m || y < m || x > W - m || y > H - m)) return null;
  const { w, h } = size(q);
  if (h < 0.15 * H || w < h * 0.2 || w > h * 0.64 || !onFloor(scene, q, 4)) return null;
  if (cover(scene.masks.block, W, H, q).on > 0.1) return null;
  // малко по-широко и по-високо: касата на старата врата не бива да се подава
  const cx = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4;
  const grow = (p: Pt, top: boolean): Pt => [cx + (p[0] - cx) * 1.08, top ? p[1] - 0.025 * h : p[1]];
  return { wall: -1, s: 0, quad: [grow(q[0], true), grow(q[1], true), grow(q[2], false), grow(q[3], false)], replace: true, score: 10 };
}

/** Всички позволени места за предмета в снимката (стъпка 40 мм по стените) */
export function spots(scene: PlaceScene, shape: ItemShape): Spot[] {
  const out: Spot[] = [];
  const { width: W } = scene;
  const step = 40 * scene.scale;
  scene.walls.forEach((wall, index) => {
    const edge = (shape.flat ? 0.45 : 0.2) * shape.widthMm * scene.scale;
    const run: Spot[] = [];
    const close = () => {
      // по-добре в средата на свободния участък, отколкото до ръба му
      run.forEach((spot, i) => {
        const margin = Math.min(i, run.length - 1 - i) * step;
        spot.score += 0.5 * Math.min(1, margin / (500 * scene.scale));
      });
      out.push(...run);
      run.length = 0;
    };
    for (let s = edge; s <= wall.length - edge; s += step) {
      const quad = quadAt(scene, wall, s, shape);
      const on = quad ? allowed(scene, wall, s, shape, quad) : null;
      if (!quad || on === null) {
        close();
        continue;
      }
      const { w, h } = size(quad);
      const central = 1 - Math.abs(anchorOf(quad)[0] - W / 2) / (W / 2);
      const frontal = shape.flat ? Math.min(1, w / (h * shape.ratio)) : 1;
      run.push({ wall: index, s, quad, score: 0.3 * central + 0.3 * frontal + 0.2 * on });
    }
    close();
  });
  if (shape.kind === "door") {
    const old = replaceSpot(scene);
    if (old) out.push(old);
  }
  return out;
}

/** Най-доброто място за начало */
export function bestSpot(list: Spot[]): Spot | null {
  let best: Spot | null = null;
  for (const spot of list) if (!best || spot.score > best.score) best = spot;
  return best;
}

/** Позволеното място, най-близо до точката, към която посетителят дърпа предмета */
export function nearestSpot(list: Spot[], point: Pt): Spot | null {
  let best: Spot | null = null, bestD = Infinity;
  for (const spot of list) {
    const a = anchorOf(spot.quad);
    let d = Math.hypot(a[0] - point[0], a[1] - point[1]);
    // върху старата врата: хваща се, щом точката е между двата ѝ края
    if (spot.replace && point[0] >= spot.quad[3][0] && point[0] <= spot.quad[2][0]) d = Math.min(d, Math.abs(a[1] - point[1]) * 0.25);
    if (d < bestD) {
      bestD = d;
      best = spot;
    }
  }
  return best;
}

/** Съседното място наляво или надясно (за стрелките на клавиатурата) */
export function stepSpot(list: Spot[], current: Pt, direction: -1 | 1, jump = 1): Spot | null {
  const sorted = [...list].sort((p, q) => anchorOf(p.quad)[0] - anchorOf(q.quad)[0]);
  if (!sorted.length) return null;
  let index = 0, bestD = Infinity;
  sorted.forEach((spot, i) => {
    const a = anchorOf(spot.quad);
    const d = Math.hypot(a[0] - current[0], a[1] - current[1]);
    if (d < bestD) {
      bestD = d;
      index = i;
    }
  });
  return sorted[Math.min(sorted.length - 1, Math.max(0, index + direction * jump))];
}

const box = (q: Corners) => {
  const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};

/** Застъпват ли се два предмета (повече от една двайсета от по-малкия: допирът по ръба не се брои) */
export function overlaps(a: Corners, b: Corners): boolean {
  const p = box(a), q = box(b);
  const w = Math.min(p[2], q[2]) - Math.max(p[0], q[0]), h = Math.min(p[3], q[3]) - Math.max(p[1], q[1]);
  if (w <= 0 || h <= 0) return false;
  return w * h > 0.05 * Math.min((p[2] - p[0]) * (p[3] - p[1]), (q[2] - q[0]) * (q[3] - q[1]));
}

export const kindOf = (surface: "door" | "fixture", cutout: Cutout): PlaceKind => (surface === "door" ? "door" : cutout.zone ?? "other");

/** Вече поставен предмет: мястото му в снимката и размерът му в мм */
export interface Taken {
  quad: Corners;
  shape: ItemShape;
}

/** Предмет, чийто долен ръб е под това (мм), стои „долу“: умивалник, тоалетна, шкаф, врата. Над него: огледало, горен шкаф */
const LOW_MM = 1000;
/** Най-малкото разстояние между два предмета по стената, мм */
export const GAP_MM = 80;

/**
 * Пречат ли си два предмета. Двата „долни“ (умивалник, тоалетна, шкаф, врата) не могат да са един над друг, а между
 * тях трябва да има поне GAP_MM: тоалетна под умивалника не става. Огледало или горен шкаф може да е над умивалника,
 * стига да не се застъпват и по височина (с GAP_MM между тях). Сравнява се в пикселите на снимката: мм се преобразуват
 * с мащаба на всеки предмет (височината му в пиксели ÷ височината му в мм).
 */
export function clash(a: Taken, b: Taken): boolean {
  const p = box(a.quad), q = box(b.quad);
  const pa = (p[3] - p[1]) / Math.max(1, a.shape.heightMm), pb = (q[3] - q[1]) / Math.max(1, b.shape.heightMm);
  const gap = (GAP_MM * (pa + pb)) / 2;
  if (Math.min(p[2], q[2]) - Math.max(p[0], q[0]) <= -gap) return false;
  if (a.shape.bottomMm < LOW_MM && b.shape.bottomMm < LOW_MM) return true;
  const a0 = a.shape.bottomMm, a1 = a0 + a.shape.heightMm, b0 = b.shape.bottomMm, b1 = b0 + b.shape.heightMm;
  return a0 < b1 + GAP_MM && b0 < a1 + GAP_MM;
}

/** Предметът като Taken (за clash) */
export const takenOf = (surface: "door" | "fixture", cutout: Cutout, quad: Corners, zoom = 1): Taken => ({ quad, shape: itemShape(kindOf(surface, cutout), cutout.ratio, cutout.place, zoom) });

/** Позволените места за продукта, които не пречат на вече поставените (taken) */
export function freeSpots(scene: PlaceScene, surface: "door" | "fixture", cutout: Cutout, zoom = 1, taken: Taken[] = []): Spot[] {
  const shape = itemShape(kindOf(surface, cutout), cutout.ratio, cutout.place, zoom);
  return spots(scene, shape).filter((spot) => !taken.some((other) => clash({ quad: spot.quad, shape }, other)));
}

/**
 * Мястото за продукта върху своя снимка: най-близкото позволено до точката near (при местене и смяна на размера),
 * иначе най-доброто. И в двата случая само място, което не пречи на вече сложените (taken): ако продуктът не се
 * побира до тях, той сам отива на най-близкото свободно място (на същата или на друга стена). null = няма такова място.
 */
export function placeLayer(scene: PlaceScene, surface: "door" | "fixture", cutout: Cutout, zoom = 1, near?: Pt, taken: Taken[] = []): Spot | null {
  // върху друг вече поставен предмет (врата, умивалник) не се стъпва: ако друго място няма, по-добре „няма място“
  const free = freeSpots(scene, surface, cutout, zoom, taken);
  if (near) return nearestSpot(free, near);
  // за начало: по-добре до другите предмети, отколкото точно над или под тях (тоалетна под умивалник)
  const above = (spot: Spot) => {
    const p = box(spot.quad);
    return taken.some((other) => {
      const q = box(other.quad);
      return Math.min(p[2], q[2]) - Math.max(p[0], q[0]) > 0.2 * Math.min(p[2] - p[0], q[2] - q[0]);
    });
  };
  return bestSpot(free.map((spot) => (!spot.replace && above(spot) ? { ...spot, score: spot.score - 0.6 } : spot)));
}
