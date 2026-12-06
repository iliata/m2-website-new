/**
 * Филтрите на Банята (преглед В1). Чисти функции върху данните — нищо не се измисля.
 *
 * - Покритие: полето „Покритие“ от стария сайт има 28 различни изписвания (български и имената на Grohe:
 *   Cool Sunrise, Warm Sunset, Hard Graphite, SuperSteel, Phantom Black). Събрани са в групи по цвят.
 *   Шлифованото/матовото остава в същата група — точното име е в таблицата на продукта.
 * - Вид плочка: в данните няма „гранитогрес / фаянс“ за отделната плочка (само в общите текстове на марката),
 *   затова видът е по истинския размер: квадратна, правоъгълна или тип дъска (дълга и тясна).
 */
import type { Series } from "./types";

export type FinishId = "hrom" | "cherno" | "grafit" | "byalo" | "sivo" | "stomana" | "zlato" | "rozovo-zlato" | "bronz" | "darvo";
export const FINISH_IDS: FinishId[] = ["hrom", "cherno", "grafit", "byalo", "sivo", "stomana", "zlato", "rozovo-zlato", "bronz", "darvo"];

/** Ред: по-тясното първо („шлифован черен хром“ е графит, не хром; „хром мат“ е хром) */
const FINISH_RULES: [RegExp, FinishId][] = [
  [/черен хром|graphite|графит/, "grafit"],
  [/warm sunset|розово злато/, "rozovo-zlato"],
  [/cool sunrise|злат|месинг/, "zlato"],
  [/бронз/, "bronz"],
  [/supersteel|стомана|никел/, "stomana"],
  [/черн|черен|black/, "cherno"],
  [/хром/, "hrom"],
  [/бял|бяло/, "byalo"],
  [/сив/, "sivo"],
  [/дърв/, "darvo"],
];

/** Групата на едно изписване от данните; undefined — непознато (не се показва във филтъра) */
export function finishGroup(raw: string): FinishId | undefined {
  const t = raw.toLowerCase().replace(/\s+/g, " ").trim();
  return FINISH_RULES.find(([re]) => re.test(t))?.[1];
}

export function finishOf(s: Series): FinishId | undefined {
  const raw = s.attributes["Покритие"];
  return raw ? finishGroup(raw) : undefined;
}

export type TileShape = "kvadratni" | "pravoagalni" | "daska";
export const TILE_SHAPES: TileShape[] = ["kvadratni", "pravoagalni", "daska"];

/** Видът по размера на вариантите; undefined — няма размер (не знаем) */
export function tileShapeOf(s: Series): TileShape[] | undefined {
  const out = new Set<TileShape>();
  for (const v of s.variants) {
    const a = v.format.widthMm;
    const b = v.format.lengthMm ?? v.format.lengthRangeMm?.[1];
    if (!a || !b) continue;
    const r = Math.max(a, b) / Math.min(a, b);
    out.add(r <= 1.05 ? "kvadratni" : r >= 3 ? "daska" : "pravoagalni");
  }
  return out.size ? [...out] : undefined;
}

/**
 * Част за монтаж на душа (държач, рамо, коляно, окачалка, шлаух) — преглед r5. Те са на мястото си в
 * „Душове и душ системи“, но в „Препоръчани“ отиват след истинските продукти, за да не пълнят първата
 * страница на „Санитарен фаянс“ (имената им започват на кирилица и азбучният ред ги вдигаше най-отгоре).
 * Пита, глава, система, комплект, хигиенен душ и смесител не са части, дори в името да има „рамо“ или „шлаух“
 * („… с рамо 390mm“); „държач за душ глава“ е част.
 */
export const SHOWERS_CATEGORY = "cat-340";
const SHOWER_PART = /(?<![а-я])(държач|рамо|коляно|окачалка|окочалка|стойка за ръчен душ|шлаух|маркуч)(?![а-я])/iu;
const SHOWER_WHOLE = /(пита|душ ?глава|душглава|душ систем|душ колона|тръбно окачване|термостат|смесител|смес\.|комплект|хигиенен|санитарен|за биде|alu\+)/iu;

export function isShowerPart(s: Pick<Series, "categoryId" | "name">): boolean {
  // „държач за душ глава“, „рамо за пита“ — частта е за главата, не е глава
  const whole = s.name.replace(/за (?:душ ?)?(?:глава|пита)/giu, "");
  return s.categoryId === SHOWERS_CATEGORY && SHOWER_PART.test(s.name) && !SHOWER_WHOLE.test(whole);
}
