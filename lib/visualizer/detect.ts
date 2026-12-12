/**
 * От суровия изход на модела към маските на стаята. Чисти функции (без браузър), за да се мерят и извън него
 * (scripts/visualizer/probe-detect.ts) със същия код, който върви при посетителя.
 */
import { coverage, refineMasks, wallObjects, type RawSegmentation, type RoomMasks } from "./image-ops";
import { cameraFor, colorMasks, ownState, seedQuad, type OwnState } from "./studio-scene";
/** Повърхностите с маска от разпознаването (за четката) */
export type MaskSurface = "floor" | "wall";

/**
 * model: под и стени от модела; modelNoWall: само под; modelColorFloor: стените са от модела, а подът, който
 * моделът не е видял, е намерен по цвят; color: моделът не е тръгнал, подът е по цвят; noFloor: няма под.
 */
export type DetectResult = "model" | "modelNoWall" | "modelColorFloor" | "color" | "noFloor";

/**
 * Дългата страна на снимката, която вижда моделът (двете страни са кратни на 32). Измерено върху пробните снимки
 * (docs/VISUALIZER.md, „Разпознаването: измерване“): при 640 стените и дребните предмети излизат по-точно,
 * отколкото при 512, а над 640 няма печалба.
 */
export const SEG_SIDE = 640;
/**
 * Класовете на ADE20K, които ни трябват → групи: 0 под, 1 стена, 2 врата, 3 прозорец, 4 таван, 5 килим,
 * 6 завеса, щора или стъклена врата (там не се слага врата или санитария)
 */
export const SEG_GROUP_OF: Record<number, number> = { 3: 0, 0: 1, 14: 2, 8: 3, 5: 4, 28: 5, 18: 6, 63: 6, 58: 6 };
export const SEG_GROUPS = 7;

/** Под този дял от снимката подът се брои за ненамерен */
const MIN_FLOOR = 0.02;

/**
 * Килимът като под: когато моделът почти не вижда под (под 4 % от снимката е „под“ с увереност над 50 %), а „килим“
 * е поне 10 %, вероятността за килим се добавя към тази за под. Моделът бърка светъл паркет „рибена кост“ с килим
 * (hol-shiroka: ~90 % от истинския под е означен като килим). Измерено на 16 снимки: 0,406 → 0,718 за тази, без
 * влошаване на другите (docs/plans/visualizer-eval.md, „Поправки след обработката“).
 */
const RUG_FLOOR = { floorBelow: 0.04, rugAtLeast: 0.1 };

/**
 * Кога разпознаването е несигурно и четката се отваря с подсказка (вместо слабата маска да се покаже мълчаливо).
 * Подът: намерен по цвят, от килима, под 7 % от снимката или повече меки (несигурни) пиксели, отколкото сигурни.
 * Стената: меките пиксели са над 60 % от сигурните. Праговете са от 16-те снимки за оценка (същия документ):
 * подът хваща 4 от 4 снимки с IoU под 0,6, без добра; стената хваща 3 от 4 с IoU под 0,5 и една с 0,66.
 */
const DOUBT = { floorShare: 0.07, floorSoft: 1, wallSoft: 0.6 };

/** Дял от снимката, където групата е над 50 % (тогава тя е и най-вероятният клас) */
function leadShare(raw: RawSegmentation, group: number) {
  const n = raw.w * raw.h;
  let count = 0;
  for (let i = 0; i < n; i++) count += Number(raw.groups[group * n + i] >= 128);
  return count / n;
}

export function rugAsFloor(raw: RawSegmentation): RawSegmentation | null {
  const n = raw.w * raw.h;
  if (raw.groups.length < 6 * n || leadShare(raw, 0) >= RUG_FLOOR.floorBelow || leadShare(raw, 5) < RUG_FLOOR.rugAtLeast) return null;
  const groups = raw.groups.slice();
  for (let i = 0; i < n; i++) groups[i] = Math.max(groups[i], groups[5 * n + i]);
  return { ...raw, groups };
}

/** Дял на сигурните пиксели (алфа ≥ 128) и колко меки пиксели (алфа 1–254) има спрямо тях */
function maskStats(mask: Uint8ClampedArray) {
  let on = 0, soft = 0;
  for (const v of mask) { on += Number(v >= 128); soft += Number(v > 0 && v < 255); }
  return { share: on / mask.length, soft: soft / Math.max(1, on) };
}

/** Повърхностите, за които разпознаването е несигурно: първо подът */
export function doubtful(masks: RoomMasks, floorGuessed: boolean): MaskSurface[] {
  const floor = maskStats(masks.floor), wall = maskStats(masks.wall);
  const out: MaskSurface[] = [];
  if (floorGuessed || floor.share < DOUBT.floorShare || floor.soft > DOUBT.floorSoft) out.push("floor");
  if (wall.share > 0.01 && wall.soft > DOUBT.wallSoft) out.push("wall");
  return out;
}

/** Подът по цвят, когато моделът вижда стаята, но не и пода: стените, вратите и прозорците от модела остават */
function colorFloorInto(masks: RoomMasks, pixels: ImageData) {
  const colour = colorMasks(pixels, seedQuad(pixels.width, pixels.height), cameraFor(pixels)).floor;
  for (let i = 0; i < colour.length; i++) {
    const taken = Math.max(masks.wall[i], masks.door[i], masks.block[i]);
    masks.floor[i] = Math.min(colour[i], 255 - taken);
    masks.front[i] = Math.min(masks.front[i], 255 - masks.floor[i]);
  }
}

/**
 * Подът, стените и мебелите от изхода на модела. Ако моделът е сигурен само за малка част от пода (тъмен под до
 * тъмен диван), сигурната част се разлива по цвят там, където моделът допуска под. Ако и така няма под, а стени
 * има, подът се търси по цвят, но стените от модела се пазят (преди се губеха). Без модел (raw = null): само по цвят.
 */
export function roomFromSegmentation(raw: RawSegmentation | null, pixels: ImageData, tune?: Parameters<typeof refineMasks>[2]): { own: OwnState; result: DetectResult; uncertain: MaskSurface[] } {
  if (raw) {
    const fromRug = rugAsFloor(raw);
    if (fromRug) raw = fromRug;
    let masks = refineMasks(raw, pixels, tune);
    if (coverage(masks.floor) < MIN_FLOOR * 2) {
      const grown = refineMasks(raw, pixels, tune, true);
      if (coverage(grown.floor) > coverage(masks.floor)) masks = grown;
    }
    let byColour = false;
    if (coverage(masks.floor) < MIN_FLOOR && coverage(masks.wall) > 0.05) {
      colorFloorInto(masks, pixels);
      byColour = true;
    }
    if (coverage(masks.floor) >= MIN_FLOOR) {
      // лампи, ключове и картини по стената: остават остри отпред или се покриват изцяло, без петна
      const objects = wallObjects(masks, pixels);
      const own = ownState(pixels, masks, "model", cameraFor(pixels, masks.floor));
      own.objects = objects.length;
      return { own, result: byColour ? "modelColorFloor" : coverage(own.masks.wall) > 0.01 ? "model" : "modelNoWall",
        uncertain: doubtful(own.masks, byColour || !!fromRug) };
    }
  }
  const camera = cameraFor(pixels);
  const masks = colorMasks(pixels, seedQuad(pixels.width, pixels.height), camera);
  return { own: ownState(pixels, masks, "color", camera), result: coverage(masks.floor) >= MIN_FLOOR ? "color" : "noFloor", uncertain: ["floor"] };
}
