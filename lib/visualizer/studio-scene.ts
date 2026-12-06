/**
 * Сцената на визуализатора: снимката, повърхностите в нея (под, стени, врата) и местата за санитария.
 * Два източника:
 *  - примерна стая (рендер от Blender с готови маски и карта на светлината), по договора в docs/ROOMS2.md,
 *    а за старите стаи (само под) — по public/visualizer/rooms/<стая>/room.json;
 *  - снимка на посетителя: маските идват от модела за разпознаване (или по цвят, ако моделът не тръгне),
 *    геометрията — от преценката за камерата (room-geometry.ts), светлината — от самата снимка (image-ops.ts).
 * Само за браузъра.
 */
import { homography, type Mat3, type Pt } from "./homography";
import { LIGHT_ALBEDO, baseLines, coverage, floorWallBoundary, fit, grayscale, lightMap, lightTint, maskTop, straighten, wallColumns, type BaseLine, type LightMap, type RoomMasks } from "./image-ops";
import { autoFloorMask } from "./own-photo";
import {
  cameraFromHorizon, estimateCamera, faceIndex, facesFromLines, floorPxToMm, frontalWall, horizonY, makeCamera, project, quadFromMask, quadPxToMm,
  DEFAULT_PITCH, type Camera, type WallFace,
} from "./room-geometry";
import type { GLPlane, GLScene, MaskData } from "./studio-gl";
import type { Corners } from "./studio-types";

/** Най-дългата страна на качената снимка в редактора, px */
export const MAX_SIDE = 1600;

export interface ScenePlane extends GLPlane {
  key: string;
  pxToMm: Mat3;
  /** посоката на шарката по подразбиране, градуси */
  rotation: number;
  /** около коя точка (мм) се върти шарката */
  pivot: Pt;
}

export interface Slot {
  quad: Corners;
  widthMm: number;
  heightMm: number;
  /** повърхност със собствена маска и светлина (вратата в примерните стаи) */
  plane?: string;
}

export interface ManualQuad {
  quad: Corners;
  /** размерът на посочения правоъгълник в метри */
  a: number;
  b: number;
}

export interface OwnState {
  pixels: ImageData;
  masks: RoomMasks;
  /** как е намерен подът: от модела или по цвят */
  auto: "model" | "color";
  camera: Camera;
  /** мащаб на шарките, който посетителят е избрал (1 = според преценката) */
  scale: number;
  floorQuad?: ManualQuad;
  wallQuad?: ManualQuad;
  tint: [number, number, number];
  lights: { floor?: LightMap; wall?: LightMap };
  /** правите, по които подът опира в стените (намират се веднъж, заедно с маските) */
  lines?: BaseLine[];
}

export interface StudioScene {
  /** „own“ или идентификаторът на примерната стая */
  id: string;
  label: string;
  size: [number, number];
  photo: HTMLCanvasElement | HTMLImageElement;
  planes: ScenePlane[];
  slots: { door?: Slot; basin?: Slot; toilet?: Slot };
  front?: MaskData;
  /** светлината за изрязаните снимки, когато няма карта на светлината */
  gain: [number, number, number];
  /** стаята „преди“, когато основата е друга снимка (банята без умивалника и тоалетната) */
  before?: HTMLImageElement;
  /** предметите от „преди“, които остават, докато мястото им не се заеме: мястото и повърхността с очертанието им */
  keep?: { zone: "basin" | "toilet"; plane: string }[];
  own?: OwnState;
}

export interface SampleRoomInfo {
  id: string;
  label: string;
  /** папката с файловете, завършва с „/“ */
  base: string;
  version: 1 | 2;
  /** съдържанието на room.json */
  json: unknown;
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`image ${src}`));
    img.src = src;
  });
}

export function makeCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export const toGLScene = (scene: StudioScene): GLScene => ({
  size: scene.size,
  photo: scene.photo,
  planes: Object.fromEntries(scene.planes.map((p) => [p.key, { mask: p.mask, light: p.light, lightAlbedo: p.lightAlbedo }])),
  front: scene.front,
  before: scene.before,
});

/* ───────────────────────── примерните стаи ───────────────────────── */

interface Quad2 { quadPx: Corners; widthMm: number; heightMm: number }
interface Room2 {
  size: [number, number];
  floor: { points: { mm: Pt; px: Pt }[]; defaultDirectionDeg?: number };
  wall?: Quad2;
  wall2?: Quad2;
  door?: Quad2;
  zones?: { basin?: Quad2; toilet?: Quad2 };
  /** банята: суфиксът на втория комплект файлове, без умивалника и тоалетната */
  variants?: Record<string, unknown>;
}

/** Сивото, при което светлината не променя нищо (за повърхностите, които само изрязват) */
const FLAT_LIGHT: MaskData = { width: 1, height: 1, data: new Uint8Array([128, 128, 128, 255]) };
const FLAT_ALBEDO = ((128 / 255 + 0.055) / 1.055) ** 2.4;

/**
 * Матрицата на стена, чийто правоъгълник излиза извън кадъра (дясната стена в банята): знакът се избира така,
 * че видимата част да е „пред камерата“. За ориентир служи ъгъл на правоъгълника, който е в кадъра.
 */
function facing(m: Mat3, quad: Corners, size: [number, number]): Mat3 {
  const cx = (quad[0][0] + quad[1][0] + quad[2][0] + quad[3][0]) / 4, cy = (quad[0][1] + quad[1][1] + quad[2][1] + quad[3][1]) / 4;
  const inside = quad.filter(([x, y]) => x >= 0 && y >= 0 && x <= size[0] && y <= size[1]);
  const [x, y] = inside.length ? inside[0] : [cx, cy];
  return positive(m, x + (cx - x) * 0.02, y + (cy - y) * 0.02);
}

/** Една или няколко маски, събрани в един канал на по-малък размер */
function sumMasks(images: (HTMLImageElement | undefined)[], w: number, h: number): Float32Array {
  const out = new Float32Array(w * h);
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  for (const image of images) {
    if (!image) continue;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(image, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    for (let i = 0; i < out.length; i++) out[i] += data[i * 4];
  }
  return out;
}

/** Очертанието на предмета в мястото: там, където в комплекта без него се вижда повърхност, а с него — не */
function keepMask(withIt: Float32Array, without: Float32Array, w: number, h: number, quad: Corners, k: number): MaskData {
  const xs = quad.map((p) => p[0] * k), ys = quad.map((p) => p[1] * k);
  const bw = Math.max(...xs) - Math.min(...xs), bh = Math.max(...ys) - Math.min(...ys);
  const x0 = Math.max(0, Math.floor(Math.min(...xs) - bw * 0.3)), x1 = Math.min(w, Math.ceil(Math.max(...xs) + bw * 0.3));
  const y0 = Math.max(0, Math.floor(Math.min(...ys) - bh * 0.6)), y1 = Math.min(h, Math.ceil(Math.max(...ys) + bh * 0.5));
  const data = new Uint8Array(w * h);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) data[y * w + x] = Math.max(0, Math.min(255, without[y * w + x] - withIt[y * w + x]));
  return { width: w, height: h, data };
}
interface Room1 { size: [number, number]; lightAlbedo: number; floorPoints: { mm: Pt; px: Pt }[]; plankAngle: number }

const floorMatrix = (points: { mm: Pt; px: Pt }[]) => homography(points.map((p) => p.px), points.map((p) => p.mm));
const center = (points: { mm: Pt }[]): Pt => [points.reduce((a, p) => a + p.mm[0], 0) / points.length, points.reduce((a, p) => a + p.mm[1], 0) / points.length];

export async function loadSampleScene(room: SampleRoomInfo): Promise<StudioScene> {
  if (room.version === 1) {
    const json = room.json as Room1;
    const [photo, mask] = await Promise.all([loadImage(`${room.base}beauty.jpg`), loadImage(`${room.base}floor-mask.png`)]);
    return {
      id: room.id, label: room.label, size: json.size, photo, slots: {}, gain: [1, 1, 1],
      planes: [{ key: "floor", mask, light: photo, lightAlbedo: json.lightAlbedo, pxToMm: floorMatrix(json.floorPoints), rotation: json.plankAngle, pivot: center(json.floorPoints) }],
    };
  }
  const json = room.json as Room2;
  // банята: рисува се върху комплекта без умивалника и тоалетната; те стоят, докато не се избере друг продукт
  const empty = json.zones && json.variants && "-empty" in json.variants ? "-empty" : "";
  const optional = (name: string, wanted: boolean) => (wanted ? loadImage(`${room.base}${name}`).catch(() => undefined) : Promise.resolve(undefined));
  const set = (suffix: string) => Promise.all([
    loadImage(`${room.base}floor-mask${suffix}.png`), optional(`wall-mask${suffix}.png`, !!json.wall),
    optional(`wall2-mask${suffix}.png`, !!json.wall2), optional(`door-mask${suffix}.png`, !!json.door),
  ]);
  const [photo, light, [floorMask, wallMask, wall2Mask, doorMask], before, usual] = await Promise.all([
    loadImage(`${room.base}beauty${empty}.jpg`), loadImage(`${room.base}light${empty}.jpg`), set(empty),
    empty ? loadImage(`${room.base}beauty.jpg`) : undefined, empty ? set("") : undefined,
  ]);
  // знакът на матрицата на пода: по точка от пода, която е в кадъра
  const seen = json.floor.points.find(({ px }) => px[0] >= 0 && px[1] >= 0 && px[0] <= json.size[0] && px[1] <= json.size[1])?.px ?? [json.size[0] / 2, json.size[1] * 0.95];
  const planes: ScenePlane[] = [{
    key: "floor", mask: floorMask, light, lightAlbedo: LIGHT_ALBEDO, pxToMm: positive(floorMatrix(json.floor.points), seen[0], seen[1]),
    rotation: json.floor.defaultDirectionDeg ?? 90, pivot: center(json.floor.points),
  }];
  const walls: [Quad2 | undefined, HTMLImageElement | undefined][] = [[json.wall, wallMask], [json.wall2, wall2Mask]];
  walls.forEach(([wall, mask], i) => {
    if (wall && mask) planes.push({ key: `wall${i}`, mask, light, lightAlbedo: LIGHT_ALBEDO, pxToMm: facing(quadPxToMm(wall.quadPx, wall.widthMm, wall.heightMm), wall.quadPx, json.size), rotation: 0, pivot: [0, 0] });
  });
  const slots: StudioScene["slots"] = {};
  if (json.door && doorMask) {
    planes.push({ key: "door", mask: doorMask, light, lightAlbedo: LIGHT_ALBEDO, pxToMm: quadPxToMm(json.door.quadPx, json.door.widthMm, json.door.heightMm), rotation: 0, pivot: [0, 0] });
    slots.door = { quad: json.door.quadPx, widthMm: json.door.widthMm, heightMm: json.door.heightMm, plane: "door" };
  }
  const keep: NonNullable<StudioScene["keep"]> = [];
  const [w, h] = fit(json.size[0], json.size[1], 1200);
  const sums = usual ? { withIt: sumMasks(usual, w, h), without: sumMasks([floorMask, wallMask, wall2Mask, doorMask], w, h) } : null;
  for (const zone of ["basin", "toilet"] as const) {
    const z = json.zones?.[zone];
    if (!z) continue;
    slots[zone] = { quad: z.quadPx, widthMm: z.widthMm, heightMm: z.heightMm };
    if (sums) {
      const key = `keep-${zone}`;
      planes.push({ key, mask: keepMask(sums.withIt, sums.without, w, h, z.quadPx, w / json.size[0]), light: FLAT_LIGHT, lightAlbedo: FLAT_ALBEDO, pxToMm: [1, 0, 0, 0, 1, 0, 0, 0, 1], rotation: 0, pivot: [0, 0] });
      keep.push({ zone, plane: key });
    }
  }
  return { id: room.id, label: room.label, size: json.size, photo, planes, slots, gain: [1, 1, 1], before, keep };
}

/* ───────────────────────── снимката на посетителя ───────────────────────── */

/** Снимката, смалена до MAX_SIDE */
export async function decodePhoto(source: Blob): Promise<{ canvas: HTMLCanvasElement; pixels: ImageData }> {
  const url = URL.createObjectURL(source);
  try {
    const img = await loadImage(url);
    if (!img.naturalWidth || !img.naturalHeight) throw new Error("empty image");
    const [w, h] = fit(img.naturalWidth, img.naturalHeight, MAX_SIDE);
    const canvas = makeCanvas(w, h);
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(img, 0, 0, w, h);
    return { canvas, pixels: ctx.getImageData(0, 0, w, h) };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Камерата за снимката: от отвесните ръбове; подът (ако е намерен) ограничава хоризонта */
export function cameraFor(pixels: ImageData, floor?: Uint8ClampedArray): Camera {
  const [w, h] = fit(pixels.width, pixels.height, 420);
  const gray = grayscale(pixels, w, h);
  for (let i = 0; i < gray.length; i++) gray[i] *= 255;
  return estimateCamera(gray, w, h, pixels.width, pixels.height, floor ? maskTop(floor, pixels.width, pixels.height) : undefined);
}

/** Трапецът, от който тръгва намирането на пода по цвят */
export function seedQuad(w: number, h: number): Corners {
  return [[w * 0.3, h * 0.66], [w * 0.7, h * 0.66], [w * 0.88, h * 0.95], [w * 0.12, h * 0.95]];
}

/** Маските без модела: подът по цвят от трапеца (или от посочените ъгли), стените остават празни */
export function colorMasks(pixels: ImageData, quad: Corners, camera: Camera): RoomMasks {
  const n = pixels.width * pixels.height;
  const floor = autoFloorMask(pixels, [quad[3], quad[2], quad[1], quad[0]], floorPxToMm(camera));
  return { width: pixels.width, height: pixels.height, floor, wall: new Uint8ClampedArray(n), door: new Uint8ClampedArray(n), front: new Uint8ClampedArray(n) };
}

/** Запълнен четириъгълник като маска */
export function quadMask(quad: Corners, w: number, h: number): Uint8ClampedArray {
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.fillStyle = "black";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "white";
  ctx.beginPath();
  quad.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
  const data = ctx.getImageData(0, 0, w, h).data;
  const out = new Uint8ClampedArray(w * h);
  for (let i = 0; i < out.length; i++) out[i] = data[i * 4];
  return out;
}

const asData = (map: LightMap): MaskData => ({ width: map.width, height: map.height, data: map.data });

/**
 * Повърхностите на качената снимка от текущото състояние (маски, камера, ръчни ъгли).
 * relight: кои карти на светлината да се сметнат наново (след промяна на маска).
 */
export function ownPlanes(own: OwnState, relight: { floor?: boolean; wall?: boolean } = {}): { planes: ScenePlane[]; faces: WallFace[] } {
  const { pixels, masks, camera } = own;
  const { width: W, height: H } = pixels;
  if (relight.floor || !own.lights.floor) own.lights.floor = lightMap(pixels, masks.floor, own.tint);
  if (relight.wall || !own.lights.wall) own.lights.wall = lightMap(pixels, masks.wall, own.tint);
  const scale = (m: Mat3): Mat3 => (own.scale === 1 ? m : [m[0] / own.scale, m[1] / own.scale, m[2] / own.scale, m[3] / own.scale, m[4] / own.scale, m[5] / own.scale, m[6], m[7], m[8]]);
  const planes: ScenePlane[] = [];
  const floorLight = own.lights.floor;
  const floorMatrix = own.floorQuad ? quadPxToMm(own.floorQuad.quad, own.floorQuad.a * 1000, own.floorQuad.b * 1000) : floorPxToMm(camera);
  planes.push({
    key: "floor", mask: { width: W, height: H, data: masks.floor }, light: asData(floorLight), lightAlbedo: floorLight.albedo,
    pxToMm: scale(positive(floorMatrix, W / 2, H * 0.9)), rotation: own.floorQuad ? 90 : 90, pivot: [0, 0],
  });
  let faces: WallFace[] = [];
  if (coverage(masks.wall) > 0.01) {
    const wallLight = own.lights.wall;
    if (own.wallQuad) {
      planes.push({
        key: "wall0", mask: { width: W, height: H, data: masks.wall }, light: asData(wallLight), lightAlbedo: wallLight.albedo,
        pxToMm: scale(positive(quadPxToMm(own.wallQuad.quad, own.wallQuad.a * 1000, own.wallQuad.b * 1000), ...quadCenter(own.wallQuad.quad))), rotation: 0, pivot: [0, 0],
      });
    } else {
      const lines = own.lines ?? [];
      const found = facesFromLines(camera, lines);
      const corners = wallColumns(lines, W);
      if (!found.some(Boolean)) {
        // линията между пода и стената не се вижда: стена срещу камерата, на разстоянието на най-далечния под
        const top = maskTop(masks.floor, W, H);
        const far = top !== undefined ? floorDepth(camera, W / 2, top + 2) : undefined;
        faces = [frontalWall(camera, far && far > 800 && far < 9000 ? far : 3500)];
        planes.push({ key: "wall0", mask: { width: W, height: H, data: masks.wall }, light: asData(wallLight), lightAlbedo: wallLight.albedo, pxToMm: scale(faces[0].pxToMm), rotation: 0, pivot: [0, 0] });
      } else {
        // коя стена е във всеки пиксел: смята се на по-малък размер (границите са прави линии)
        const [iw, ih] = fit(W, H, 800);
        const index = corners.length ? faceIndex(camera, corners, iw, ih, W, H) : undefined;
        const fallback = found.find(Boolean)!;
        found.forEach((face, i) => {
          let data = masks.wall;
          if (index) {
            data = new Uint8ClampedArray(W * H);
            for (let y = 0; y < H; y++) {
              const row = Math.min(ih - 1, Math.floor((y * ih) / H)) * iw;
              for (let x = 0; x < W; x++) if (index[row + Math.min(iw - 1, Math.floor((x * iw) / W))] === i) data[y * W + x] = masks.wall[y * W + x];
            }
            if (coverage(data) < 0.004) return;
          }
          faces.push(face ?? fallback);
          planes.push({ key: `wall${i}`, mask: { width: W, height: H, data }, light: asData(wallLight), lightAlbedo: wallLight.albedo, pxToMm: scale((face ?? fallback).pxToMm), rotation: 0, pivot: [0, 0] });
        });
      }
    }
  }
  return { planes, faces };
}

const quadCenter = (q: Corners): [number, number] => [(q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4];

/** Знакът на хомографията се избира така, че в дадената точка w > 0 (шейдърът отрязва w ≤ 0: зад хоризонта) */
function positive(m: Mat3, x: number, y: number): Mat3 {
  return m[6] * x + m[7] * y + m[8] < 0 ? (m.map((v) => -v) as Mat3) : m;
}

function floorDepth(camera: Camera, x: number, y: number): number | undefined {
  const m = floorPxToMm(camera);
  const w = m[6] * x + m[7] * y + m[8];
  return w > 1e-9 ? (m[3] * x + m[4] * y + m[5]) / w : undefined;
}

/** Светлината за вратата и санитарията върху своя снимка: колко светла е стаята спрямо добре осветена бяла стена */
function gainFor(own: OwnState): [number, number, number] {
  const mean = own.lights.wall && coverage(own.masks.wall) > 0.02 ? own.lights.wall.mean : 0.5;
  const level = Math.min(1.08, Math.max(0.5, 0.55 + mean * 0.75));
  return [level * own.tint[0], level * own.tint[1], level * own.tint[2]];
}

/** Сцена от състоянието на своята снимка */
export function ownScene(canvas: HTMLCanvasElement, own: OwnState, label: string, relight: { floor?: boolean; wall?: boolean } = {}): StudioScene {
  const { planes } = ownPlanes(own, relight);
  const { width, height } = own.pixels;
  const door = quadFromMask(own.masks.door, width, height);
  return {
    id: "own", label, size: [width, height], photo: canvas, planes, own,
    slots: door ? { door: { quad: door, widthMm: 800, heightMm: 2000 } } : {},
    front: { width, height, data: own.masks.front },
    gain: gainFor(own),
  };
}

/** Началното състояние за своя снимка от маските (от модела или по цвят) */
export function ownState(pixels: ImageData, masks: RoomMasks, auto: OwnState["auto"], camera: Camera): OwnState {
  const own: OwnState = { pixels, masks, auto, camera, scale: 1, tint: lightTint(pixels, auto === "model" ? masks.wall : undefined), lights: {} };
  findLines(own);
  return own;
}

/** Правите между пода и стените; границата в маските се изправя по тях */
export function findLines(own: OwnState) {
  const { pixels, masks } = own;
  if (coverage(masks.wall) < 0.01) {
    own.lines = [];
    return;
  }
  const [gw, gh] = fit(pixels.width, pixels.height, 420);
  const gray = grayscale(pixels, gw, gh);
  own.lines = baseLines(floorWallBoundary(masks.floor, masks.wall, pixels.width, pixels.height), gray, gw, gh, pixels.width, pixels.height);
  straighten(masks, own.lines);
}

/** Най-далечната видима точка от пода в средната част на снимката: там най-често е отсрещната стена */
export function farFloorPoint(floor: ArrayLike<number>, W: number, H: number): [number, number] | null {
  const step = Math.max(1, Math.floor(W / 80)), need = Math.max(3, Math.round(H * 0.02));
  let best: [number, number] | null = null;
  for (let x = Math.round(W * 0.15); x <= W * 0.85; x += step) {
    let run = 0;
    for (let y = 0; y < H; y++) {
      run = floor[y * W + x] >= 128 ? run + 1 : 0;
      if (run >= need) {
        const top = y - need + 1;
        if (!best || top < best[1]) best = [x, top];
        break;
      }
    }
  }
  return best;
}

/**
 * Къде да застане врата върху своя снимка, когато на нея не е разпозната врата: в средата на най-дългата права
 * между пода и стена; ако такава няма, в най-далечния край на видимия под. Стъпва на пода и е висока 2 м според
 * преценката за камерата. Приблизително е; мести се с ръка.
 */
export function doorPlace(own: OwnState, ratio: number): Corners | null {
  const line = [...(own.lines ?? [])].sort((p, q) => q.x1 - q.x0 - (p.x1 - p.x0))[0];
  let x: number, y: number;
  if (line && line.x1 - line.x0 >= own.pixels.width * 0.12) {
    x = (line.x0 + line.x1) / 2;
    y = line.a + line.b * x;
  } else {
    const far = farFloorPoint(own.masks.floor, own.pixels.width, own.pixels.height);
    if (!far) return null;
    [x, y] = far;
  }
  const m = floorPxToMm(own.camera);
  const w = m[6] * x + m[7] * y + m[8];
  if (w <= 1e-9) return null;
  const X = (m[0] * x + m[1] * y + m[2]) / w, Z = (m[3] * x + m[4] * y + m[5]) / w;
  const top = project(own.camera, X, 2000, Z);
  if (!top) return null;
  const height = Math.min(own.pixels.height * 0.8, Math.max(own.pixels.height * 0.15, y - top[1])), width = height * ratio;
  return [[x - width / 2, y - height], [x + width / 2, y - height], [x + width / 2, y], [x - width / 2, y]];
}

/** Камера без снимка за оглед: когато всичко друго се провали */
export const defaultCamera = (w: number, h: number) => makeCamera(w, h, DEFAULT_PITCH);

/** Хоризонтът като част от височината (0 = горе) и обратно: за плъзгача „Перспектива“ */
export const horizonOf = (own: OwnState) => horizonY(own.camera) / own.pixels.height;
export const withHorizon = (own: OwnState, part: number): Camera => cameraFromHorizon(own.pixels.width, own.pixels.height, part * own.pixels.height, own.camera.heightMm);
