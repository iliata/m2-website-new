/**
 * Своя снимка: намирането на пода и стените (моделът, а ако не тръгне — по цвят), четката и запазването.
 * Всичко става в браузъра; снимката не излиза от устройството. Само за браузъра.
 */
import type { Pt } from "./homography";
import { coverage, refineMasks, wallObjects, type RoomMasks } from "./image-ops";
import { packMasks, unpackMasks, type StudioProject } from "./projects";
import { cameraFor, colorMasks, decodePhoto, loadImage, makeCanvas, ownState, quadMask, seedQuad, type OwnState } from "./studio-scene";
import { canSegment, segment, type SegmentStatus } from "./segment";
import type { Corners } from "./studio-types";

export type DetectResult = "model" | "modelNoWall" | "color" | "noFloor";

/** Оставя браузъра да нарисува съобщението, преди да започне тежка сметка */
export const breathe = () => new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));

/**
 * Намира пода, стените и мебелите. Първо с модела (сваля се само при първата своя снимка); ако устройството е слабо,
 * файловете не се свалят или моделът не намери под — по цвят, от долната част на снимката.
 */
export async function detectRoom(
  canvas: HTMLCanvasElement, pixels: ImageData, onStatus: (status: SegmentStatus) => void,
): Promise<{ own: OwnState; result: DetectResult; ms?: number }> {
  if (canSegment()) {
    try {
      const raw = await segment(canvas, onStatus);
      await breathe();
      const masks = refineMasks(raw, pixels);
      if (coverage(masks.floor) >= 0.02) {
        // лампи, ключове и картини по стената: остават остри отпред или се покриват изцяло, без петна
        const objects = wallObjects(masks, pixels);
        const own = ownState(pixels, masks, "model", cameraFor(pixels, masks.floor));
        own.objects = objects.length;
        return { own, result: coverage(own.masks.wall) > 0.01 ? "model" : "modelNoWall", ms: raw.ms };
      }
    } catch {
      // моделът не тръгна: продължаваме по цвят
    }
  }
  await breathe();
  const camera = cameraFor(pixels);
  const masks = colorMasks(pixels, seedQuad(pixels.width, pixels.height), camera);
  return { own: ownState(pixels, masks, "color", camera), result: coverage(masks.floor) >= 0.02 ? "color" : "noFloor" };
}

/** Следата на четката като маска (0..255) с меки краища */
export function strokeMask(points: Pt[], radius: number, width: number, height: number): Uint8ClampedArray {
  const canvas = makeCanvas(width, height);
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.strokeStyle = ctx.fillStyle = "white";
  ctx.lineWidth = radius * 2;
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  if (points.length === 1) ctx.lineTo(points[0][0] + 0.01, points[0][1] + 0.01);
  ctx.stroke();
  const data = ctx.getImageData(0, 0, width, height).data;
  const out = new Uint8ClampedArray(width * height);
  for (let i = 0; i < out.length; i++) out[i] = data[i * 4 + 3];
  return out;
}

/**
 * Четката върху повърхност: дорисуването добавя към нея и маха от мебелите и от другата повърхност;
 * изтриването връща мястото на мебелите (те остават отпред).
 */
export function applyStroke(masks: RoomMasks, surface: "floor" | "wall", stroke: Uint8ClampedArray, erase: boolean) {
  const target = masks[surface], other = surface === "floor" ? masks.wall : masks.floor;
  for (let i = 0; i < stroke.length; i++) {
    const a = stroke[i];
    if (!a) continue;
    if (erase) {
      target[i] = Math.min(target[i], 255 - a);
      masks.front[i] = Math.max(masks.front[i], a);
    } else {
      target[i] = Math.max(target[i], a);
      other[i] = Math.min(other[i], 255 - a);
      masks.front[i] = Math.min(masks.front[i], 255 - a);
    }
  }
}

/** Посочените ъгли на пода: при намиране по цвят подът се търси наново от тях; ако нищо не излезе — самият четириъгълник */
export function floorFromCorners(own: OwnState, quad: Corners) {
  const { pixels } = own;
  if (own.auto === "color" || coverage(own.masks.floor) < 0.02) {
    let floor = colorMasks(pixels, quad, own.camera).floor;
    if (coverage(floor) < 0.02) floor = quadMask(quad, pixels.width, pixels.height);
    own.masks.floor = floor;
  }
}

const toBlob = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("blob"))), type, quality));

/** Какво се записва за своята снимка, за да се отвори стаята същата */
export async function ownToProject(canvas: HTMLCanvasElement, own: OwnState): Promise<Pick<StudioProject, "source" | "own">> {
  const { width, height } = own.pixels;
  const packed = makeCanvas(width, height);
  packed.getContext("2d")!.putImageData(new ImageData(packMasks(width, height, own.masks.floor, own.masks.wall, own.masks.front), width, height), 0, 0);
  const more = makeCanvas(width, height);
  more.getContext("2d")!.putImageData(new ImageData(packMasks(width, height, own.masks.door, own.masks.block, own.masks.smooth), width, height), 0, 0);
  return {
    source: await toBlob(canvas, "image/jpeg", 0.9),
    own: {
      auto: own.auto, camera: own.camera, scale: own.scale, floorQuad: own.floorQuad, wallQuad: own.wallQuad,
      masks: await toBlob(packed, "image/png"), masks2: await toBlob(more, "image/png"),
    },
  };
}

export async function ownFromProject(project: StudioProject): Promise<{ canvas: HTMLCanvasElement; own: OwnState } | null> {
  if (!project.source || !project.own) return null;
  const { canvas, pixels } = await decodePhoto(project.source);
  const n = pixels.width * pixels.height;
  const read = async (blob: Blob) => {
    const url = URL.createObjectURL(blob);
    try {
      const image = await loadImage(url);
      if (image.naturalWidth !== pixels.width || image.naturalHeight !== pixels.height) return null;
      const target = makeCanvas(pixels.width, pixels.height);
      const ctx = target.getContext("2d", { willReadFrequently: true })!;
      ctx.drawImage(image, 0, 0);
      return unpackMasks(ctx.getImageData(0, 0, pixels.width, pixels.height).data, n);
    } finally {
      URL.revokeObjectURL(url);
    }
  };
  const parts = await read(project.own.masks);
  if (!parts) return null;
  // втората картинка (врата, прозорци и завеси, покрити предмети) я няма в стаи, запазени преди нея
  const more = project.own.masks2 ? await read(project.own.masks2) : null;
  const empty = () => new Uint8ClampedArray(n);
  const masks: RoomMasks = { width: pixels.width, height: pixels.height, ...parts, door: more?.floor ?? empty(), block: more?.wall ?? empty(), smooth: more?.front ?? empty() };
  const own = ownState(pixels, masks, project.own.auto, project.own.camera);
  own.scale = project.own.scale;
  own.floorQuad = project.own.floorQuad;
  own.wallQuad = project.own.wallQuad;
  return { canvas, own };
}

export { toBlob as canvasBlob };
