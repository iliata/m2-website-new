/**
 * От избраните продукти към това, което се рисува: за всеки слой — повърхността, матрицата и снимката.
 * Тук са и сметките за мястото на вратата и санитарията (чисти функции, покрити с тестове).
 */
import type { Mat3, Pt } from "./homography";
import { quadPxToUnit, rotatePlane } from "./room-geometry";
import type { DrawItem } from "./studio-gl";
import type { Corners, StudioLayer, StudioMaterial, Surface } from "./studio-types";

/** Какво трябва да знае за сцената (подмножество на StudioScene, за да се тества без браузър) */
export interface SceneLike {
  size: [number, number];
  planes: { key: string; pxToMm: Mat3; rotation: number; pivot: Pt }[];
  slots: { door?: SlotLike; basin?: SlotLike; toilet?: SlotLike };
  gain: [number, number, number];
  /**
   * своя снимка: колко от светлината на стената взимат вратата и санитарията, докато стената е старата
   * (новата стена се осветява спрямо средната светлина на снимката, старата е такава, каквато е снимана)
   */
  exposure?: number;
  /** своя снимка: има сияние на светеща лампа, което се рисува върху новата стена */
  glow?: boolean;
  /** своя снимка: мебелите остават пред вратата и санитарията */
  hasFront: boolean;
  /** предметите от стаята „преди“, които остават, докато мястото им е свободно */
  before?: TexImageSource;
  keep?: { zone: "basin" | "toilet"; plane: string }[];
}
export interface SlotLike { quad: Corners; widthMm: number; heightMm: number; plane?: string }

const toLinear = (v: number) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

/** Кои повърхности могат да се сменят в сцената */
export function sceneSurfaces(scene: SceneLike, own: boolean): Surface[] {
  const out: Surface[] = [];
  if (scene.planes.some((p) => p.key === "floor")) out.push("floor");
  if (scene.planes.some((p) => p.key.startsWith("wall"))) out.push("wall");
  if (own || scene.slots.door) out.push("door");
  if (own || scene.slots.basin || scene.slots.toilet) out.push("fixture");
  return out;
}

const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** Точка в четириъгълника по части от ширината (u) и височината (v) */
const inQuad = (q: Corners, u: number, v: number): Pt => lerp(lerp(q[0], q[1], u), lerp(q[3], q[2], u), v);

/**
 * Предмет с отношение на страните ratio (ширина ÷ височина), вписан в мястото: стъпил долу, по средата.
 * Мястото е с истински размер widthMm × heightMm, така че предметът не се разтяга.
 */
export function containQuad(slot: SlotLike, ratio: number): Corners {
  const slotRatio = slot.widthMm / slot.heightMm;
  const w = ratio >= slotRatio ? 1 : ratio / slotRatio;
  const h = ratio >= slotRatio ? slotRatio / ratio : 1;
  const u0 = (1 - w) / 2, v0 = 1 - h;
  return [inQuad(slot.quad, u0, v0), inQuad(slot.quad, u0 + w, v0), inQuad(slot.quad, u0 + w, 1), inQuad(slot.quad, u0, 1)];
}

/**
 * Санитария в мястото ѝ в примерната баня. Мястото е правоъгълник на стената, а предметът излиза пред нея, затова:
 * умивалникът виси от горния ръб (малко по-ниско, колкото издава напред) и заема около три четвърти от ширината;
 * тоалетната стъпва долу и е малко по-едра и по-ниско, колкото се подава към нас. Приблизително е.
 */
export function zoneQuad(slot: SlotLike, ratio: number, zone: "basin" | "toilet"): Corners {
  const slotRatio = slot.widthMm / slot.heightMm;
  if (zone === "basin") {
    const w = Math.min(0.78, (ratio / slotRatio) * 0.9), h = (w * slotRatio) / ratio;
    const u0 = (1 - w) / 2, v0 = 0.1;
    return [inQuad(slot.quad, u0, v0), inQuad(slot.quad, u0 + w, v0), inQuad(slot.quad, u0 + w, v0 + h), inQuad(slot.quad, u0, v0 + h)];
  }
  const fit = containQuad(slot, ratio);
  const lift = (fit[3][1] - fit[0][1]) * 0.1;
  return moveQuad(scaleQuad(fit, 1.15), 0, lift);
}

/** Мястото по подразбиране върху своя снимка: вратата до стената вдясно, санитарията долу по средата */
export function defaultQuad(size: [number, number], surface: "door" | "fixture", ratio: number, index = 0): Corners {
  const [W, H] = size;
  const w = Math.min(surface === "door" ? W * 0.6 : W * 0.28, (surface === "door" ? H * 0.5 : H * 0.24) * ratio);
  const h = w / ratio;
  const cx = surface === "door" ? W * 0.72 : W * (0.5 + 0.16 * ((index % 3) - 1) * (index ? 1 : 0));
  const bottom = surface === "door" ? H * 0.74 : H * 0.84;
  return [[cx - w / 2, bottom - h], [cx + w / 2, bottom - h], [cx + w / 2, bottom], [cx - w / 2, bottom]];
}

export const moveQuad = (q: Corners, dx: number, dy: number): Corners => q.map(([x, y]) => [x + dx, y + dy]) as Corners;

/** Мащабиране около средата на долния ръб: предметът остава стъпил на същото място */
export function scaleQuad(q: Corners, k: number): Corners {
  const anchor: Pt = [(q[2][0] + q[3][0]) / 2, (q[2][1] + q[3][1]) / 2];
  return q.map(([x, y]) => [anchor[0] + (x - anchor[0]) * k, anchor[1] + (y - anchor[1]) * k]) as Corners;
}

/** Правоъгълникът около четириъгълника, като части от снимката (за рамката, която се плъзга) */
export function quadBox(q: Corners, size: [number, number]) {
  const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  return { left: x0 / size[0], top: y0 / size[1], width: (x1 - x0) / size[0], height: (y1 - y0) / size[1] };
}

/** Четириъгълникът да не излиза изцяло от снимката */
export function keepInside(q: Corners, size: [number, number]): Corners {
  const xs = q.map((p) => p[0]), ys = q.map((p) => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const dx = Math.min(size[0], Math.max(0, cx)) - cx, dy = Math.min(size[1], Math.max(0, cy)) - cy;
  return dx || dy ? moveQuad(q, dx, dy) : q;
}

/** Къде стои слоят с изрязана снимка: собственото му място или мястото в стаята */
export function layerQuad(scene: SceneLike, layer: StudioLayer): { quad: Corners; slot?: SlotLike } | null {
  const cutout = layer.material.cutout;
  if (!cutout) return null;
  if (layer.quad) return { quad: layer.quad };
  if (layer.surface === "door") return scene.slots.door ? { quad: scene.slots.door.quad, slot: scene.slots.door } : null;
  const slot = cutout.zone ? scene.slots[cutout.zone] : undefined;
  return slot && cutout.zone ? { quad: zoneQuad(slot, cutout.ratio, cutout.zone), slot } : null;
}

/**
 * Колко мм покрива снимката на плочката. Цяла плочка покрива себе си. Мостра (част от повърхността, с отношение
 * на страните sample) се приема за най-малката, която покрива цяла плочка: така във всяка плочка влиза различно
 * парче от мострата и шарката не се повтаря огледално. Едрината на шарката при мостра е приблизителна.
 */
export function tileTexMm(widthMm: number, heightMm: number, sample?: number): [number, number] {
  if (!sample) return [widthMm, heightMm];
  const h = Math.max(heightMm, widthMm / sample);
  return [h * sample, h];
}

/** Снимките, които трябват за слоевете */
export function layerSources(layers: StudioLayer[]): string[] {
  const out = new Set<string>();
  for (const { material } of layers) {
    const src = material.planks?.atlas ?? material.tile?.src ?? material.cutout?.src;
    if (src) out.add(src);
  }
  return [...out];
}

const ORDER: Surface[] = ["floor", "wall", "door", "fixture"];

/** Какво се рисува върху снимката, в реда под → стени → врата → санитария */
export function buildItems(scene: SceneLike, layers: StudioLayer[], images: Map<string, TexImageSource>): DrawItem[] {
  const items: DrawItem[] = [];
  const sorted = [...layers].sort((a, b) => ORDER.indexOf(a.surface) - ORDER.indexOf(b.surface));
  // умивалникът и тоалетната от стаята „преди“ остават, докато на тяхното място не се сложи друг продукт
  let keptDone = false;
  const keepItems = () => {
    keptDone = true;
    if (!scene.before) return;
    for (const kept of scene.keep ?? []) {
      if (layers.some((l) => l.surface === "fixture" && !l.quad && l.material.cutout?.zone === kept.zone)) continue;
      items.push({ type: "cutout", pxToUnit: [1 / scene.size[0], 0, 0, 0, 1 / scene.size[1], 0, 0, 0, 1], image: scene.before, pad: 0, plane: kept.plane, gain: [1, 1, 1], shadow: 0 });
    }
  };
  for (const layer of sorted) {
    const { material } = layer;
    const seed = layer.seed ?? 1;
    if (layer.surface === "floor" || layer.surface === "wall") {
      const planes = scene.planes.filter((p) => (layer.surface === "floor" ? p.key === "floor" : p.key.startsWith("wall")));
      for (const plane of planes) {
        if (material.planks) {
          const atlas = images.get(material.planks.atlas);
          if (atlas) items.push({ type: "planks", plane: plane.key, pxToMm: rotatePlane(plane.pxToMm, plane.rotation + (layer.rotation ?? 0), plane.pivot), planks: material.planks, atlas, seed });
        } else if (material.tile) {
          const image = images.get(material.tile.src);
          const t = material.tile;
          if (!image) continue;
          const texMm = tileTexMm(t.widthMm, t.heightMm, t.sample);
          items.push({
            type: "tile", plane: plane.key, pxToMm: rotatePlane(plane.pxToMm, layer.rotation ?? 0, plane.pivot), image,
            widthMm: t.widthMm, heightMm: t.heightMm, texMm, sample: !!t.sample,
            grout: [toLinear(t.grout[0]), toLinear(t.grout[1]), toLinear(t.grout[2])], groutMm: t.groutMm, seed,
          });
        }
      }
      // сиянието на светеща лампа се слага върху новата стена (веднъж, след всички части на стената)
      if (layer.surface === "wall" && scene.glow) items.push({ type: "glow" });
      continue;
    }
    if (!keptDone) keepItems();
    const cutout = material.cutout;
    const placed = layerQuad(scene, layer);
    const image = cutout ? images.get(cutout.src) : undefined;
    if (!cutout || !placed || !image) continue;
    const lit = placed.slot?.plane;
    if (scene.hasFront && !lit) {
      // своя снимка: вратата е вградена в стената (тънка сянка по ръба), санитарията хвърля сянка на стената и пода
      // и е по-тъмна там, където опира. Светлината (яркост, цвят, посока) е тази на стената около предмета:
      // като на новата стена, ако стената е сменена, иначе като на снимката.
      const stands = layer.surface === "fixture" && cutout.place?.mount !== "wall";
      const look = layer.surface === "door" ? { shadow: 0.36, shadowShift: [0.004, 0.003] as [number, number], tight: 1 }
        : stands ? { shadow: 0.36, shadowShift: [0.02, 0.012] as [number, number], ground: 0.5, contact: 0.62, stands: true }
          : { shadow: 0.42, shadowShift: [0.022, 0.04] as [number, number], contact: 0.34 };
      const newWall = layers.some((l) => l.surface === "wall");
      items.push({
        type: "cutout", pxToUnit: quadPxToUnit(placed.quad), image, pad: cutout.pad, behindFront: true, gain: scene.gain,
        lightFrom: scene.planes.find((p) => p.key.startsWith("wall"))?.key, exposure: newWall ? 1 : scene.exposure ?? 1, ...look,
      });
      continue;
    }
    items.push({
      type: "cutout", pxToUnit: quadPxToUnit(placed.quad), image, pad: cutout.pad, plane: lit, behindFront: !lit && scene.hasFront,
      gain: scene.gain, shadow: layer.surface === "fixture" ? 0.32 : lit ? 0 : 0.14,
    });
  }
  if (!keptDone) keepItems();
  return items;
}

/** Един продукт на повърхност; при санитарията — по един на място (мивка, тоалетна) или няколко свободни */
export function applyMaterial(layers: StudioLayer[], surface: Surface, material: StudioMaterial, make: () => StudioLayer, replaceId?: string): StudioLayer[] {
  const target = replaceId
    ? layers.find((l) => l.id === replaceId)
    : surface === "fixture"
      ? layers.find((l) => l.surface === "fixture" && !l.quad && !!material.cutout?.zone && l.material.cutout?.zone === material.cutout.zone)
      : layers.find((l) => l.surface === surface);
  if (target) return layers.map((l) => (l === target ? { ...l, material, surface } : l));
  return [...layers, make()];
}
