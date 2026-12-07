/**
 * От суровия изход на модела към маските на стаята. Чисти функции (без браузър), за да се мерят и извън него
 * (scripts/visualizer/probe-detect.ts) със същия код, който върви при посетителя.
 */
import { coverage, refineMasks, wallObjects, type RawSegmentation, type RoomMasks } from "./image-ops";
import { cameraFor, colorMasks, ownState, seedQuad, type OwnState } from "./studio-scene";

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
export function roomFromSegmentation(raw: RawSegmentation | null, pixels: ImageData, tune?: Parameters<typeof refineMasks>[2]): { own: OwnState; result: DetectResult } {
  if (raw) {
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
      return { own, result: byColour ? "modelColorFloor" : coverage(own.masks.wall) > 0.01 ? "model" : "modelNoWall" };
    }
  }
  const camera = cameraFor(pixels);
  const masks = colorMasks(pixels, seedQuad(pixels.width, pixels.height), camera);
  return { own: ownState(pixels, masks, "color", camera), result: coverage(masks.floor) >= MIN_FLOOR ? "color" : "noFloor" };
}
