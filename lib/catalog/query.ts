/**
 * Каталогът като заявка (Фаза 3, решения 3, 5, 6): филтрите идват от адреса, сървърът подбира, подрежда и
 * разделя на страници. Чисти функции — без четене на файлове (данните идват през CatalogSource).
 *
 * Всеки филтър казва за серията „да“, „не“ или „не знаем“. Показваме само „да“ (само сигурни стойности);
 * „не знаем“ се брои отделно → „Още N продукта без информация за …“ (допълнение на собственика към решение 3).
 */
import { slugify } from "@/lib/slug";
import { FINISH_IDS, type FinishId, finishOf, isShowerPart, TILE_SHAPES, type TileShape, tileShapeOf } from "./bath";
import { roomFit, roomTier } from "./rooms";
import { isSegmentId, type SegmentId } from "./segments";
import { appearance } from "./appearance";
import type { Price, RoomKey, Series, Tone, Variant } from "./types";

export const PAGE_SIZE = 24;

/** „Подходящ за“ (решение 3) */
export type FlagId = "kuhnya-banya" | "deca-lyubimtsi" | "otoplenie";
export const FLAG_IDS: FlagId[] = ["kuhnya-banya", "deca-lyubimtsi", "otoplenie"];
export const TONES: Tone[] = ["white", "light", "natural", "grey", "dark"];
const ROOMS: RoomKey[] = ["spalnya", "banya", "kabinet", "hol", "kuhnya", "koridor", "terasa"];

export type Sort = "rec" | "asc" | "desc";
export type CatalogLook = "wood" | "stone";
export type PriceBasis = "area" | "piece";
/** Филтрите, при които може да няма информация */
export type UnknownKey = FlagId | "ton" | "pomeshtenie" | "forma";

export interface CatalogQuery {
  /** Подкатегория (чип) — slug */
  vid?: string;
  za: FlagId[];
  ton?: Tone;
  /** Марка — slug */
  marka?: string;
  pomeshtenie?: RoomKey;
  /** Вид обект („По вид обект“, lib/catalog/segments.ts) */
  obekt?: SegmentId;
  /** Колекция (вратите) — slug */
  kolektsiya?: string;
  /** Покритие (банята) — групата */
  pokritie?: FinishId;
  /** Вид плочка по размера (банята) */
  forma?: TileShape;
  tarsi?: string;
  podredi: Sort;
  stranitsa: number;
  /** Показва и продуктите без информация за този филтър; "vse" — тези без информация за 2+ филтъра (преглед В4) */
  bezInfo?: BezInfo;
  izgled?: CatalogLook;
  ot?: number;
  do?: number;
  merka?: PriceBasis;
  shirina?: number;
  snimki?: "detail";
}

/** „vse“ = без пълна информация (не знаем за 2 или повече от избраните филтри) */
export type BezInfo = UnknownKey | "vse";

type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
const amount = (v: string | undefined) => v && /^\d{1,5}(?:\.\d{1,2})?$/u.test(v) ? Number(v) : undefined;

export function parseQuery(params: Params): CatalogQuery {
  const za = (one(params.za) ?? "").split(",").filter((x): x is FlagId => FLAG_IDS.includes(x as FlagId));
  const ton = one(params.ton) as Tone | undefined;
  const room = one(params.pomeshtenie) as RoomKey | undefined;
  const sort = one(params.podredi);
  const page = Number(one(params.stranitsa));
  const bez = one(params["bez-info"]) as BezInfo | undefined;
  const pokritie = one(params.pokritie) as FinishId | undefined;
  const forma = one(params.forma) as TileShape | undefined;
  return {
    vid: one(params.vid),
    za,
    ton: ton && TONES.includes(ton) ? ton : undefined,
    marka: one(params.marka),
    pomeshtenie: room && ROOMS.includes(room) ? room : undefined,
    obekt: isSegmentId(one(params.obekt)) ? (one(params.obekt) as SegmentId) : undefined,
    kolektsiya: one(params.kolektsiya),
    pokritie: pokritie && FINISH_IDS.includes(pokritie) ? pokritie : undefined,
    forma: forma && TILE_SHAPES.includes(forma) ? forma : undefined,
    tarsi: one(params.tarsi)?.slice(0, 80),
    podredi: sort === "asc" || sort === "desc" ? sort : "rec",
    stranitsa: Number.isInteger(page) && page > 1 ? Math.min(page, 400) : 1,
    bezInfo: bez && ([...FLAG_IDS, "ton", "pomeshtenie", "forma", "vse"] as string[]).includes(bez) ? bez : undefined,
    izgled: one(params.izgled) === "wood" ? "wood" : one(params.izgled) === "stone" ? "stone" : undefined,
    ot: amount(one(params.ot)),
    do: amount(one(params.do)),
    merka: one(params.merka) === "piece" ? "piece" : one(params.merka) === "area" ? "area" : undefined,
    shirina: amount(one(params.shirina)),
    snimki: one(params.snimki) === "detail" ? "detail" : undefined,
  };
}

/** Адресът със сменени филтри (стойност undefined/празна → маха параметъра). Страницата се нулира. */
export function queryHref(base: string, q: CatalogQuery, change: Partial<CatalogQuery> = {}): string {
  const next = { ...q, stranitsa: 1, bezInfo: undefined, ...change };
  const p = new URLSearchParams();
  if (next.vid) p.set("vid", next.vid);
  if (next.za.length) p.set("za", FLAG_IDS.filter((f) => next.za.includes(f)).join(","));
  if (next.ton) p.set("ton", next.ton);
  if (next.marka) p.set("marka", next.marka);
  if (next.pomeshtenie) p.set("pomeshtenie", next.pomeshtenie);
  if (next.obekt) p.set("obekt", next.obekt);
  if (next.kolektsiya) p.set("kolektsiya", next.kolektsiya);
  if (next.pokritie) p.set("pokritie", next.pokritie);
  if (next.forma) p.set("forma", next.forma);
  if (next.tarsi) p.set("tarsi", next.tarsi);
  if (next.podredi !== "rec") p.set("podredi", next.podredi);
  if (next.bezInfo) p.set("bez-info", next.bezInfo);
  if (next.izgled) p.set("izgled", next.izgled);
  if (next.ot !== undefined) p.set("ot", String(next.ot));
  if (next.do !== undefined) p.set("do", String(next.do));
  if (next.merka) p.set("merka", next.merka);
  if (next.shirina !== undefined) p.set("shirina", String(next.shirina));
  if (next.snimki) p.set("snimki", next.snimki);
  if (next.stranitsa > 1) p.set("stranitsa", String(next.stranitsa));
  const s = p.toString();
  return s ? `${base}?${s}` : base;
}

type Match = "yes" | "no" | "unknown";

/** Сигурният тон на варианта */
export const toneOf = (v: Variant): Tone | undefined => (v.tone?.confident ? v.tone.value : undefined);

export function flagMatch(s: Series, flag: FlagId): Match {
  const c = s.characteristics;
  if (flag === "kuhnya-banya") {
    // „За кухня и баня“ = подходящ и за баня (за кухнята само → не е и за баня)
    if (!c.moisture?.confident) return "unknown";
    return c.moisture.value === "bathroom" ? "yes" : "no";
  }
  if (flag === "deca-lyubimtsi") {
    if (!c.durability?.confident) return "unknown";
    return c.durability.value === "family" || c.durability.value === "commercial" ? "yes" : "no";
  }
  if (!c.underfloorHeating?.confident) return "unknown";
  return c.underfloorHeating.value ? "yes" : "no";
}

export function toneMatch(s: Series, tone: Tone): Match {
  const known = s.variants.map((variant) => catalogTone(s, variant));
  if (known.includes(tone)) return "yes";
  return known.every(Boolean) ? "no" : "unknown";
}

function catalogTone(series: Series, variant: Variant): Tone | undefined {
  return toneOf(variant) ?? appearance(series, variant).tone;
}

function relevantVariants(series: Series, query: CatalogQuery, withTone: boolean) {
  return series.variants.filter((variant) => {
    if (withTone && query.ton && catalogTone(series, variant) !== query.ton) return false;
    if (query.izgled && !appearance(series, variant)[query.izgled]) return false;
    if (query.shirina && (!variant.format.widthMm || variant.format.widthMm < query.shirina * 10)) return false;
    if (query.ot !== undefined || query.do !== undefined) {
      const { price } = variant;
      const unit = query.merka === "piece" ? "бр." : "м²";
      if (!price || price.currency !== "EUR" || price.unit !== unit
        || price.amount < (query.ot ?? 0) || price.amount > (query.do ?? Infinity)) return false;
    }
    return true;
  });
}

export function catalogVariants(series: Series, query: CatalogQuery) {
  const relevant = relevantVariants(series, query, true);
  return relevant.length ? relevant : relevantVariants(series, query, false);
}

/** Отбелязана стая или подходящ вид (lib/catalog/rooms.ts, Фаза 5) */
export function roomMatch(s: Series, room: RoomKey): Match {
  return roomFit(s, room);
}

/** Вид плочка: не знаем, ако няма размер */
export function shapeMatch(s: Series, shape: TileShape): Match {
  const shapes = tileShapeOf(s);
  if (!shapes) return "unknown";
  return shapes.includes(shape) ? "yes" : "no";
}

const norm = (t: string) => t.toLowerCase().replace(/\s+/g, " ").trim();
export const brandSlug = (b: string) => slugify(b);
export const collectionSlug = (c: string) => slugify(c);

/** Категорията на серията и всичките ѝ родители (slug) — чипът за подкатегория включва и по-дълбоките */
export type CategoryOf = (s: Series) => string[];

/** Филтрите без „не знаем“ (вид, марка, колекция, търсене) */
function hardMatch(s: Series, q: CatalogQuery, categoryOf: CategoryOf): boolean {
  if (q.vid && !categoryOf(s).includes(q.vid)) return false;
  if (q.obekt && !s.segments?.includes(q.obekt)) return false;
  if (q.marka && (!s.brand || brandSlug(s.brand) !== q.marka)) return false;
  if (q.kolektsiya && (!s.collection || collectionSlug(s.collection) !== q.kolektsiya)) return false;
  if (q.pokritie && finishOf(s) !== q.pokritie) return false;
  if ((q.izgled || q.ot !== undefined || q.do !== undefined || q.shirina) && !relevantVariants(s, q, false).length) return false;
  if (q.tarsi) {
    const words = norm(q.tarsi).split(" ");
    const hay = norm([s.name, s.brand, s.collection, ...s.variants.map((v) => `${v.name} ${v.code}`)].filter(Boolean).join(" "));
    if (!words.every((w) => hay.includes(w))) return false;
  }
  return true;
}

/**
 * Сериите за броя до един филтър: всички „твърди“ филтри на заявката без самия него
 * (на „Смесители“ до „Черно“ стои броят на черните смесители, не на всичко черно в Банята).
 */
export function facetScope(all: Series[], q: CatalogQuery, categoryOf: CategoryOf, omit: "vid" | "marka" | "kolektsiya" | "pokritie" | "obekt"): Series[] {
  const rest = { ...q, [omit]: undefined };
  return all.filter((s) => hardMatch(s, rest, categoryOf));
}

/** Всички „меки“ филтри на заявката с отговора им за серията */
function softMatches(s: Series, q: CatalogQuery): [UnknownKey, Match][] {
  const out: [UnknownKey, Match][] = q.za.map((f) => [f, flagMatch(s, f)]);
  if (q.ton) {
    const subset = relevantVariants(s, q, false);
    const tones = subset.map((variant) => catalogTone(s, variant));
    out.push(["ton", tones.includes(q.ton) ? "yes" : tones.every(Boolean) ? "no" : "unknown"]);
  }
  if (q.pomeshtenie) out.push(["pomeshtenie", roomMatch(s, q.pomeshtenie)]);
  if (q.forma) out.push(["forma", shapeMatch(s, q.forma)]);
  return out;
}

const hasPhoto = (s: Series) => s.variants.some((v) => v.images.length > 0);
const isInStock = (s: Series) => s.variants.some((v) => v.availability === "in_stock");

/**
 * „Препоръчани“ (решение 5): снимка + цена + сигурен цвят → основен продукт (частите за монтаж на душа след
 * него, преглед r5) → на склад → повече цветове. Промоцията не се вдига.
 */
export function recommendedRank(s: Series): number[] {
  const complete = hasPhoto(s) && !!s.priceFrom && (s.variants.some((v) => toneOf(v)) || !s.variants.some((v) => v.tone));
  return [complete ? 0 : 1, isShowerPart(s) ? 1 : 0, isInStock(s) ? 0 : 1, -s.variants.length];
}

function compareRecommended(a: Series, b: Series): number {
  const ra = recommendedRank(a);
  const rb = recommendedRank(b);
  for (let i = 0; i < ra.length; i++) if (ra[i] !== rb[i]) return ra[i] - rb[i];
  return a.name.localeCompare(b.name, "bg");
}

export interface CatalogResult {
  /** Всички подходящи (за брояча) */
  total: number;
  page: number;
  /** Показаните (страници 1…N) */
  items: Series[];
  hasMore: boolean;
  /** За всеки активен филтър: колко серии отговарят на всичко друго, но за този филтър не знаем */
  unknown: { key: UnknownKey; count: number }[];
  /** Сериите без информация, които са показани заради `bez-info` */
  shownUnknown: Set<string>;
  /** Колко серии са без информация за 2+ активни филтъра (преглед В4); 0, когато вече са показани */
  partialCount: number;
  /** Показаните „без пълна информация“ (`bez-info=vse`) — най-отдолу */
  shownPartial: Set<string>;
}

export function runQuery(all: Series[], q: CatalogQuery, categoryOf: CategoryOf, pageSize?: number): CatalogResult {
  const hard = all.filter((s) => hardMatch(s, q, categoryOf));
  const matched: Series[] = [];
  const unknownCount = new Map<UnknownKey, number>();
  const shownUnknown = new Set<string>();
  const extra: Series[] = [];
  const partial: Series[] = [];
  for (const s of hard) {
    const soft = softMatches(s, q);
    if (soft.some(([, m]) => m === "no")) continue;
    const unknown = soft.filter(([, m]) => m === "unknown");
    if (!unknown.length) {
      matched.push(s);
      continue;
    }
    // не знаем за един филтър → бележка „без информация за …“ за него
    if (unknown.length === 1) {
      const key = unknown[0][0];
      unknownCount.set(key, (unknownCount.get(key) ?? 0) + 1);
      if (q.bezInfo === key) {
        extra.push(s);
        shownUnknown.add(s.id);
      }
    } else partial.push(s); // за 2+ — „без пълна информация“, най-отдолу (преглед В4)
  }
  // при избрана стая отбелязаните стаи са първи (Фаза 5), после подходящият вид
  const room = q.pomeshtenie;
  const tier = (s: Series) => (room && roomTier(s, room) === "marked" ? 0 : 1);
  const prices = new Map<string, number>();
  if (q.podredi !== "rec") {
    for (const series of [...matched, ...extra, ...partial]) {
      const options = catalogVariants(series, q);
      const selected = options.find((variant) => variant.images.length) ?? options[0];
      const price = pageSize ? selected?.price : series.priceFrom;
      if (price) prices.set(series.id, price.amount);
    }
  }
  const compare = (a: Series, b: Series) => {
    if (q.podredi === "rec") return compareRecommended(a, b);
    const first = prices.get(a.id);
    const second = prices.get(b.id);
    if (first === undefined || second === undefined) {
      return Number(first === undefined) - Number(second === undefined) || a.name.localeCompare(b.name, "bg");
    }
    return q.podredi === "asc" ? first - second : second - first;
  };
  matched.sort((a, b) => (q.podredi === "rec" ? tier(a) - tier(b) : 0) || compare(a, b));
  extra.sort(compare);
  partial.sort(compare);
  const showPartial = q.bezInfo === "vse";
  const list = [...matched, ...extra, ...(showPartial ? partial : [])];
  const page = pageSize ? Math.min(q.stranitsa, Math.max(1, Math.ceil(list.length / pageSize))) : q.stranitsa;
  const end = page * (pageSize ?? PAGE_SIZE);
  const shown = list.slice(pageSize ? end - pageSize : 0, end);
  return {
    total: list.length,
    page,
    items: shown,
    hasMore: list.length > end,
    unknown: [...unknownCount].filter(([k]) => k !== q.bezInfo).map(([key, count]) => ({ key, count })),
    shownUnknown,
    partialCount: showPartial ? 0 : partial.length,
    shownPartial: new Set(showPartial ? partial.map((s) => s.id) : []),
  };
}

/** Снимката на картата: при филтър по цвят — на подходящия вариант; иначе първият вариант със снимка */
export function cardVariant(s: Series, tone?: Tone): Variant {
  const withPhoto = s.variants.filter((v) => v.images.length);
  const inTone = tone ? withPhoto.filter((v) => toneOf(v) === tone) : [];
  const pool = inTone.length ? inTone : withPhoto;
  // избраната в панела главна снимка води; после вариант със снимка на самия продукт (мостра), за да е ясно какво се продава
  return pool.find((v) => v.primaryImage) ?? pool.find((v) => v.imageRoles?.includes("product")) ?? pool[0] ?? s.variants[0];
}

/** „24,90“ */
export const money = (n: number) => n.toLocaleString("bg-BG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** „24,90 €/м²“; без мярка → „24,90 €“ */
export function priceText(p: Price): string {
  return `${money(p.amount)} €${p.unit ? `/${p.unit}` : ""}`;
}

/** Цената на картата: „от 24,90 €/м²“, ако вариантите са на различни цени; null → „Цена при запитване“ */
export function cardPrice(s: Series): string | null {
  if (!s.priceFrom) return null;
  const prices = new Set(s.variants.filter((v) => v.price).map((v) => v.price!.amount));
  return `${prices.size > 1 ? "от " : ""}${priceText(s.priceFrom)}`;
}

/** „Kährs Wood Design Saxon“; без повторение, когато цветът е само името на модела („Врата Galeria ALU“) — преглед Д3 */
export function variantName(s: Series, v: Variant, sep = " "): string {
  const c = v.colorName?.trim();
  if (!c || s.name.toLowerCase().endsWith(c.toLowerCase())) return s.name;
  return `${s.name}${sep}${c}`;
}

/** Брой за човек: „1 продукт“, „5 продукта“ */
export const countText = (n: number, one = "продукт", many = "продукта") => `${n.toLocaleString("bg-BG")} ${n === 1 ? one : many}`;
