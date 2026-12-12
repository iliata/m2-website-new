/**
 * Серия → Варианти (решение 1, Фаза 2): серия = марка + колекция + материал; вариантите се различават
 * по цвят и размер. Съмнителните групирания са с groupingConfident: false и отиват за преглед.
 */
import type { SectionId } from "@/config/sections";
import { slugify } from "@/lib/slug";
import { leadSentence } from "./description";
import {
  brandName,
  colorNameFrom,
  durabilityFrom,
  formatFrom,
  isTileProduct,
  materialFrom,
  moistureFrom,
  plankKindFrom,
} from "./parse";
import type { Category, Characteristics, Fact, Format, Material, PlankKind, Price, Product, RoomKey, Series, Variant } from "./types";

/** Раздели с пълните характеристики (решение 5). Останалите пазят само таблицата. */
export const RICH_SECTIONS: SectionId[] = ["floors", "walls", "outdoor"];

const MATERIAL_SECTION: Partial<Record<Material, SectionId>> = {
  laminate: "floors",
  parquet: "floors",
  hybrid: "floors",
  vinyl: "floors",
  pvc: "floors",
  linoleum: "floors",
  carpet: "floors",
  sport: "floors",
  underlay: "floors",
  skirting: "floors",
  profile: "floors",
  decking: "outdoor",
  turf: "outdoor",
  "wall-panel": "walls",
  "wall-3d": "walls",
  "wall-pvc": "walls",
  tool: "pro",
  ceramic: "bath",
};

// \b не работи с кирилица в JS, затова краят на думата е изричен
const SERVICE = /^(КОНСУЛТАЦИЯ|ОГЛЕД|МОНТАЖ|ДОСТАВКА)(?=$|[^а-яё])/i;

/** Ключ на колекцията без фаската и знаците: „Chateau Hidro + 4V“ → „chateau hidro“ */
export function collectionKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[®™+]/g, " ")
    .replace(/\b[24]v\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const cleanCollection = (raw: string) =>
  raw
    .replace(/[®™]/g, "")
    .replace(/\s*\+?\s*\b[24]V\b/g, "")
    .replace(/\s+/g, " ")
    .trim();

const n = (x: number) => String(x).replace(".", ",");

/** Етикет на бутона за размер: „270 × 2200 мм · 11 мм“; плочките — „60 × 120 см · 9,5 мм“ (дебелината в мм) */
export function formatLabel(f: Format, unit: "mm" | "cm" = "mm"): string | null {
  const k = unit === "cm" ? 10 : 1;
  const u = unit === "cm" ? "см" : "мм";
  // в мм числото остава както е (107,95); в см — до един знак след запетаята
  const d = (x: number) => n(unit === "cm" ? Math.round((x / k) * 10) / 10 : x);
  const len = f.lengthRangeMm ? `${d(f.lengthRangeMm[0])}–${d(f.lengthRangeMm[1])}` : f.lengthMm ? d(f.lengthMm) : null;
  const size = f.widthMm && len ? `${d(f.widthMm)} × ${len} ${u}` : null;
  const thick = f.thicknessMm?.length ? `${f.thicknessMm.map(n).join(" / ")} мм` : null;
  const parts = [size, thick].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}

const emptySlots = (): Variant["visualizer"] => ({ textureUrl: null, textureSizeMm: null, layingPattern: null, gloss: null, cutoutUrl: null });

/** Помещения по влагата и материала (производно, само за подовете и стените) */
/** Домашни подове: за тях стаите следват от влагата */
const HOME_FLOORS: Material[] = ["laminate", "parquet", "hybrid", "vinyl", "carpet"];

/**
 * Стаите се извеждат (source: derived) само там, където следват от данните: домашни подове по влагата им,
 * декинг и трева → тераса. За PVC, линолеум, спортни, стени и търговски клас — нищо (не измисляме).
 */
export function roomsFrom(c: Characteristics): Fact<RoomKey[]> | undefined {
  const material = c.material?.value;
  if (!material) return undefined;
  if (material === "decking" || material === "turf") return { value: ["terasa"], source: "derived", confident: true };
  if (!HOME_FLOORS.includes(material)) return undefined;
  // при винила и мокета клас „офис и магазин“ обикновено значи търговски продукт (Desso, Tarkett loose-lay);
  // по-здравият ламинат/паркет/хибрид си остава и за дома
  if ((material === "vinyl" || material === "carpet") && c.durability?.value === "commercial") return undefined;
  const living: RoomKey[] = ["spalnya", "hol", "kabinet"];
  if (material === "carpet") return { value: living, source: "derived", confident: true };
  const moisture = c.moisture?.confident ? c.moisture.value : undefined;
  if (moisture === "bathroom") return { value: [...living, "koridor", "kuhnya", "banya"], source: "derived", confident: true };
  if (moisture === "kitchen") return { value: [...living, "koridor", "kuhnya"], source: "derived", confident: true };
  return { value: [...living, "koridor"], source: "derived", confident: true };
}

/** След AI и отговорите на собственика влагата/класът може да са други → стаите се изчисляват отново */
export function refreshRooms(series: Series[]) {
  for (const s of series) {
    if (!RICH_SECTIONS.includes(s.sectionId)) continue;
    if (s.characteristics.rooms && s.characteristics.rooms.source !== "derived") continue;
    const rooms = roomsFrom(s.characteristics);
    if (rooms) s.characteristics.rooms = rooms;
    else delete s.characteristics.rooms;
  }
}


/* ───────── врати (решение 14, Фаза 3, вариант Б) ───────── */

/** Съкращения, които остават с главни букви */
const ACRONYMS = new Set(["CPL", "ALU", "KW", "EI", "PVC", "SPC", "LVT", "WPC", "HDF", "MDF", "WC", "LED", "TIK-QR", "XL", "XXL"]);

/**
 * Име за хората от името на стария сайт (само главни букви): кирилицата — с малки букви (първата дума с главна),
 * латинските думи — с главна буква, съкращенията и кодовете с цифри или точки — както са.
 */
export function prettyName(raw: string): string {
  const cap = (w: string) => w.toLowerCase().replace(/\p{L}/u, (c) => c.toUpperCase());
  return raw
    .trim()
    .split(/\s+/)
    .map((w, i) => {
      const latin = /[a-z]/i.test(w) && !/[а-яё]/i.test(w);
      if (latin) return ACRONYMS.has(w.toUpperCase()) || /\d|\./.test(w) || /^[IVX]{2,4}$/.test(w) ? w : cap(w);
      return i === 0 ? cap(w) : w.toLowerCase();
    })
    .join(" ");
}

const DOOR_KINDS: [RegExp, string][] = [
  [/^ИНТЕРИОРНА ВРАТА(?=$|[^А-ЯЁ])/i, "Врата"],
  [/^ДРЪЖКА(?=$|[^А-ЯЁ])/i, "Дръжка"],
];
/** Покрития: една и съща врата/дръжка в друго покритие е вариант на серията. Най-дългите първо. */
const DOOR_FINISH = ["ЗА ГЛАНЦОВИ ВРАТИ", "FOLIA FINISH", "GOLD PINK SATIN", "BLACK MATT", "SHINY CHROME", "PAINTED", "SYNCHRO", "FINISH", "BRASS", "CELL", "CPL", "KW"];
const DOOR_BRAND_WORDS = /(?:^|\s)(?:VENUS DESIGN|BARANSKI (?:PREMIUM|OPTIMO))(?=\s|$)/gi;
/** Покритията в текста, по реда им (цели думи) */
function finishesIn(text: string): { rest: string; found: string[] } {
  let rest = ` ${text.toUpperCase().replace(/\s+/g, " ")} `;
  const found: { at: number; w: string }[] = [];
  for (const w of DOOR_FINISH) {
    const at = rest.indexOf(` ${w} `);
    if (at < 0) continue;
    found.push({ at, w });
    rest = rest.slice(0, at + 1) + " ".repeat(w.length) + rest.slice(at + 1 + w.length);
  }
  return { rest: rest.replace(/\s+/g, " ").trim(), found: found.sort((a, b) => a.at - b.at).map((x) => x.w) };
}

/** Врата или дръжка: вид, модел (без марката, фалца и покритието) и покритието. Каси и системи → null. */
export function doorModel(name: string): { kind: string; model: string; finish: string[] } | null {
  const kind = DOOR_KINDS.find(([re]) => re.test(name.trim()));
  if (!kind) return null;
  const base = name.trim().replace(kind[0], "").replace(/\([^)]*\)/g, " ").replace(DOOR_BRAND_WORDS, " ");
  const { rest, found } = finishesIn(base);
  return rest ? { kind: kind[1], model: rest, finish: found } : null;
}

/** Етикет на варианта: покритието от името, иначе от категорията, иначе моделът */
function finishLabel(name: string, categoryName: string | undefined, model: string): string {
  const own = (doorModel(name)?.finish ?? []).filter((w) => w !== "KW");
  if (own.length) return prettyName(own.join(" "));
  const fromCat = finishesIn((categoryName ?? "").replace(/\([^)]*\)/g, " ")).found.filter((w) => w !== "KW");
  return prettyName(fromCat.length ? fromCat.join(" ") : model);
}

/** Само букви и цифри, малки — за сравняване на марки („D.R.E“ = „DRE“) */
const brandKey = (s: string) => s.toLowerCase().replace(/[^a-z0-9а-я]/g, "");

/**
 * Марката на продукт без марка (дръжките на DRE, преглед Д3): от първия удебелен ред на описанието
 * („DRE Polaris – дръжка …“), и то само ако е марка, която вече е в данните на други продукти.
 */
function brandFromDescription(html: string, known: string[]): string | null {
  const head = html.match(/<strong>([^<]+)<\/strong>/i)?.[1]?.trim();
  if (!head) return null;
  const first = brandKey(head.split(/\s+/)[0]);
  const lower = head.toLowerCase();
  return known.find((b) => lower.startsWith(`${b.toLowerCase()} `) || (first && brandKey(b) === first)) ?? null;
}

interface Draft {
  key: string;
  /** ключът без категорията: една и съща серия в няколко категории на стария сайт */
  baseKey: string;
  sectionId: SectionId;
  brand: string | null;
  collection: string | null;
  material?: Fact<Material>;
  products: Product[];
  confident: boolean;
  note?: string;
  /** Врата/дръжка: „Врата“ + модел */
  door?: { kind: string; model: string };
  brandFromText?: boolean;
}

/** Еднаквите на вид варианти получават думите от името си, които другите от групата нямат */
function labelTwins(variants: Variant[]) {
  const groups = new Map<string, Variant[]>();
  for (const v of variants) {
    const k = `${v.colorName ?? ""}|${v.formatLabel ?? ""}`;
    groups.set(k, [...(groups.get(k) ?? []), v]);
  }
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    const toks = g.map((v) => v.name.split(/\s+/).filter(Boolean));
    g.forEach((v, i) => {
      const own = toks[i].filter((t) => !toks.every((other) => other.includes(t)));
      if (own.length) v.colorName = [v.colorName, own.join(" ")].filter(Boolean).join(" · ");
    });
  }
}

/** Аксесоари: всеки модел е отделна серия и няма какво да се групира */
const ACCESSORY: Material[] = ["skirting", "underlay", "profile", "tool"];

/** Подсказка от AI (Claude Code) за серията на продукт без колекция в данните */
export type CollectionHint = { collection: string; confident: boolean; note: string };

const words = (t: string) => t.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
/** Подсказката се приема само ако всичките ѝ думи ги има в името на продукта (нищо измислено) */
export const hintFitsName = (hint: string, name: string) => {
  const inName = new Set(words(name));
  const w = words(hint);
  return w.length > 0 && w.every((x) => inName.has(x));
};

function mostCommon<T>(facts: (Fact<T> | undefined)[]): Fact<T> | undefined {
  const present = facts.filter((f): f is Fact<T> => !!f);
  if (!present.length) return undefined;
  const counts = new Map<string, { f: Fact<T>; c: number }>();
  for (const f of present) {
    const k = JSON.stringify(f.value);
    const e = counts.get(k) ?? { f, c: 0 };
    e.c++;
    counts.set(k, e);
  }
  const best = [...counts.values()].sort((a, b) => b.c - a.c)[0];
  // ако вариантите не са съгласни, стойността е несигурна → за преглед
  return counts.size === 1 && present.length === facts.length ? best.f : { ...best.f, confident: false };
}

/** Таблиците на всички варианти (вратите в две покрития имат различни цветове); различните стойности — с „ / “ */
function mergeAttributes(products: Product[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const prod of products)
    for (const [k, v] of Object.entries(prod.attributes)) {
      let val = v.trim();
      if (!val) continue;
      // старият сайт понякога повтаря клетката два пъти без разделител („…, acaciagray dark, …, acacia“)
      const half = val.length / 2;
      if (Number.isInteger(half) && val.slice(0, half) === val.slice(half)) val = val.slice(0, half);
      if (!out[k]) out[k] = val;
      else if (!out[k].split(" / ").includes(val)) out[k] = `${out[k]} / ${val}`;
    }
  return out;
}

const cheaper = (a: Price | null, b: Price | null) => (!a ? b : !b ? a : b.amount < a.amount ? b : a);

export function buildSeries(
  products: Product[],
  categories: Category[],
  hints: Record<string, CollectionHint> = {},
): { series: Series[]; excluded: { id: string; name: string; reason: string }[] } {
  const excluded: { id: string; name: string; reason: string }[] = [];
  const drafts = new Map<string, Draft>();
  // най-дългите първо: „Ideal Standard“ преди „Ideal“
  const knownBrands = [...new Set(products.flatMap((x) => brandName(x.brand ?? x.attributes["Производител"]) ?? []))].sort((a, b) => b.length - a.length);

  for (const prod of products) {
    if (prod.isDemo) continue;
    if (SERVICE.test(prod.name.trim())) {
      excluded.push({ id: prod.id, name: prod.name, reason: "услуга, не продукт" });
      continue;
    }
    const cats = [prod.categoryId, ...(prod.listedIn ?? []).filter((c) => c !== prod.categoryId)];
    const material = materialFrom(cats, prod.name, prod.attributes["Тип"]);
    const sectionId = prod.sectionId ?? (material ? MATERIAL_SECTION[material.value] : undefined);
    if (!sectionId) {
      excluded.push({ id: prod.id, name: prod.name, reason: "без раздел" });
      continue;
    }
    const ownBrand = brandName(prod.brand ?? prod.attributes["Производител"]);
    const brand = ownBrand ?? (sectionId === "doors" ? brandFromDescription(prod.description, knownBrands) : null);
    const rich = RICH_SECTIONS.includes(sectionId);
    const hint = hints[prod.id];
    const fromData = prod.attributes["Колекция"]?.trim() || null;
    const fromAi = !fromData && rich && hint && hintFitsName(hint.collection, prod.name) ? hint : undefined;
    const rawCollection = fromData ?? fromAi?.collection ?? null;

    let key: string;
    let confident = true;
    let note: string | undefined;
    const door = sectionId === "doors" ? doorModel(prod.name) : null;
    if (door) {
      // вариант Б: същият модел в друго покритие; колекцията трябва да съвпада (Modern ≠ Modern CPL)
      key = ["doors", brand ?? "-", door.kind, door.model, rawCollection ? collectionKey(rawCollection) : "-"].join("|");
    } else if (rich && rawCollection) {
      key = [sectionId, brand ?? "-", collectionKey(rawCollection), material?.value ?? "-"].join("|");
      if (fromAi && !fromAi.confident) {
        confident = false;
        note = `серията е предложена от AI по името: ${fromAi.note}`;
      }
    } else {
      key = `single|${prod.id}`;
      // без колекция в подовете/стените: не знаем серията (освен при аксесоарите — там всеки модел е отделен)
      if (rich && !(material && ACCESSORY.includes(material.value))) confident = false;
    }
    // серията никога не събира продукти от различни категории на стария сайт (решение № 88): ключът е и по категория
    const baseKey = key;
    if (!key.startsWith("single|")) key = `${key}|${prod.categoryId}`;
    const d = drafts.get(key) ?? {
      key,
      baseKey,
      sectionId,
      brand,
      collection: rawCollection ? cleanCollection(rawCollection) : null,
      material,
      products: [],
      confident,
      ...(note ? { note } : {}),
      ...(door ? { door: { kind: door.kind, model: door.model } } : {}),
      // марката от описанието не влиза в адреса: адресите (и 301 към тях) остават същите
      ...(brand && !ownBrand ? { brandFromText: true } : {}),
    };
    if (!confident) d.confident = false;
    if (note && !d.note) d.note = note;
    d.products.push(prod);
    drafts.set(key, d);
  }

  const catName = new Map(categories.map((c) => [c.id, c.name]));
  const catSlug = new Map(categories.map((c) => [c.id, c.slug]));
  // една серия в няколко категории на стария сайт (мокет на ролка и на плочи, CELL и CPL, разпродажба): всяка
  // категория е отделна серия; името казва коя, а адресът на първата остава същият
  // главната част (запазва името и адреса): с най-много продукти, за предпочитане в категория с раздел (не разпродажбата)
  const catSection = new Map(categories.map((c) => [c.id, c.sectionId]));
  const mainOf = new Map<string, Draft>();
  const weight = (d: Draft) => (catSection.get(d.products[0].categoryId) ? 100_000 : 0) + d.products.length;
  for (const d of drafts.values()) {
    const cur = mainOf.get(d.baseKey);
    if (!cur || weight(d) > weight(cur)) mainOf.set(d.baseKey, d);
  }
  const usedSlugs = new Set<string>();
  const series: Series[] = [];
  for (const d of drafts.values()) {
    const rich = RICH_SECTIONS.includes(d.sectionId);
    const first = d.products[0];
    const secondary = mainOf.get(d.baseKey) !== d;
    const baseName = d.door
      ? `${d.door.kind} ${prettyName(d.door.model)}`
      : d.collection && rich
        ? [d.brand, d.collection].filter(Boolean).join(" ")
        : prettyName(first.name);
    // втората част на серията носи името на своята категория от стария сайт, без бележката в скоби
    const partLabel = (catName.get(first.categoryId) ?? "").replace(/\s*\(.*\)\s*$/, "").trim();
    const name = secondary && partLabel ? `${baseName} · ${partLabel}` : baseName;

    const variants: Variant[] = d.products.map((prod) => {
      const tile = isTileProduct(prod);
      const format = formatFrom(prod.name, prod.attributes, tile ? "cm" : "mm");
      return {
        id: prod.id,
        slug: prod.slug,
        code: prod.code,
        name: prod.name,
        colorName: d.door
          ? d.products.length > 1
            ? finishLabel(prod.name, catName.get(prod.categoryId), d.door.model)
            : null
          : rich && d.collection
            ? colorNameFrom(prod.name, d.brand, d.collection)
            : null,
        format,
        formatLabel: formatLabel(format, tile ? "cm" : "mm"),
        images: prod.images,
        price: prod.price,
        oldPrice: prod.oldPrice ?? null,
        secondaryPrice: prod.secondaryPrice ?? null,
        isPromo: !!prod.isPromo,
        availability: prod.availability,
        visualizer: emptySlots(),
        ...(prod.sourceUrl ? { sourceUrl: prod.sourceUrl } : {}),
      };
    });

    // съмнително: два варианта с еднакъв цвят и размер
    let confident = d.confident;
    let groupingNote = d.confident ? undefined : (d.note ?? "в данните няма колекция — не е ясно към коя серия е");
    const sig = new Set<string>();
    for (const v of variants) {
      const s = `${v.colorName ?? ""}|${v.formatLabel ?? ""}`;
      if (sig.has(s) && variants.length > 1) {
        confident = false;
        groupingNote = "два варианта с еднакъв цвят и размер — може да са различни серии";
      }
      sig.add(s);
    }

    // варианти, които изглеждат еднакви (същият цвят и размер): добавяме различаващия ги код от името (S2, A1, 41020040R)
    labelTwins(variants);

    const characteristics: Characteristics = {};
    let plankKinds: PlankKind[] | undefined;
    if (rich) {
      const mat = d.material;
      if (mat) characteristics.material = mat;
      const dur = mostCommon(d.products.map((x) => durabilityFrom(x.attributes)));
      if (dur) characteristics.durability = dur;
      const moist = mostCommon(d.products.map((x) => moistureFrom(mat?.value, `${x.name} ${x.attributes["Колекция"] ?? ""}`)));
      if (moist) characteristics.moisture = moist;
      // видът е на ниво вариант; на серията — само ако всички варианти са еднакви
      const kinds = variants.map((v, i) => plankKindFrom(d.products[i].attributes, v.format, mat?.value));
      kinds.forEach((k, i) => k && (variants[i].plankKind = k));
      const distinct = [...new Set(kinds.filter(Boolean).map((k) => k!.value))];
      if (distinct.length === 1 && kinds.every(Boolean)) characteristics.plankKind = kinds[0]!;
      if (distinct.length) plankKinds = distinct;
      const thick = [...new Set(variants.flatMap((v) => v.format.thicknessMm ?? []))].sort((a, b) => a - b);
      if (thick.length) characteristics.thicknessMm = { value: thick, source: "table", confident: true };
      const rooms = roomsFrom(characteristics);
      if (rooms) characteristics.rooms = rooms;
    }

    // вратите на различни марки може да имат еднакво име (Glass на Baranski Premium и Optimo)
    let slug = slugify(d.door ? [baseName, d.brandFromText ? null : d.brand].filter(Boolean).join(" ") : baseName) || first.slug;
    if (secondary) slug = `${slug}-${catSlug.get(first.categoryId) ?? slugify(first.id)}`;
    if (usedSlugs.has(slug)) slug = `${slug}-${slugify(d.material?.value ?? first.id)}`;
    let i = 2;
    while (usedSlugs.has(slug)) slug = `${slug.replace(/-\d+$/, "")}-${i++}`;
    usedSlugs.add(slug);

    const description = d.products.map((x) => x.description).sort((a, b) => b.length - a.length)[0] ?? "";
    // описанието под заглавието е на избрания вариант, ако неговото е друго (преглед Д3)
    const seriesLead = leadSentence(description);
    d.products.forEach((x, i) => {
      const own = x.description && x.description !== description ? leadSentence(x.description) : null;
      if (own && own !== seriesLead) variants[i].lead = own;
    });
    series.push({
      id: `series-${slug}`,
      slug,
      name,
      brand: d.brand,
      collection: d.collection,
      sectionId: d.sectionId,
      categoryId: first.categoryId,
      description,
      characteristics,
      attributes: rich ? {} : mergeAttributes(d.products),
      variants,
      ...(plankKinds ? { plankKinds } : {}),
      priceFrom: variants.reduce<Price | null>((acc, v) => cheaper(acc, v.price), null),
      groupingConfident: confident,
      ...(groupingNote ? { groupingNote } : {}),
    });
  }
  return { series, excluded };
}

/**
 * Съмнителни групирания, които AI в Claude Code е погледнал и потвърдил (data/enrichment/grouping-ok.json: slug → защо).
 * Връща slug-овете, които ги няма (за да не се губят тихо).
 */
export function confirmGrouping(series: Series[], ok: Record<string, string>): string[] {
  const bySlug = new Map(series.map((s) => [s.slug, s]));
  const unknown: string[] = [];
  for (const [slug, why] of Object.entries(ok)) {
    const s = bySlug.get(slug);
    if (!s) {
      unknown.push(slug);
      continue;
    }
    s.groupingConfident = true;
    s.groupingNote = `потвърдено от AI: ${why}`;
  }
  return unknown;
}

/** Категорията на стария сайт за всеки материал (slug) — за сериите, които са само в „Разпродажба“/„Промоции“ */
const MATERIAL_CATEGORY: Partial<Record<Material, string>> = {
  laminate: "laminat",
  parquet: "parket",
  hybrid: "hibriden-parket",
  vinyl: "lvt-spc-nastilki",
  pvc: "pvc-nastilki",
  linoleum: "linoleum",
  carpet: "moket",
  sport: "sportni-nastilki",
  decking: "deking",
  turf: "izkustvena-treva",
  "wall-panel": "stenni-oblitsovki",
  "wall-3d": "stenni-oblitsovki",
  "wall-pvc": "stenni-oblitsovki",
  underlay: "podlozhki",
  skirting: "pervazi",
  profile: "laysni",
  tool: "profesionalni-instrumenti-i-aksesoari-romus",
  ceramic: "plochki-granitogres-i-fayans",
};

/** Плочка за баня по името: размер „60/120“ или думите гранитогрес/фаянс */
const TILE_NAME = /(?:^|\s)\d{2,3}(?:[.,]\d)?\/\d{2,3}(?:[.,]\d)?(?=\s|$)|ГРАНИТОГРЕС|(?:^|\s)ФАЯНС(?=$|[^А-ЯЁ])/i;

/**
 * Серия, чиято категория е извън раздела ѝ (само в „Разпродажба“/„Промоции“), получава категорията на материала,
 * за да има адрес /<раздел>/<категория>/<серия>. Промоцията остава етикет на варианта.
 */
export function assignHomeCategory(series: Series[], categories: Category[]) {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const bySlug = new Map(categories.map((c) => [c.slug, c]));
  const root = (id: string) => {
    let c = byId.get(id);
    while (c?.parentId && byId.get(c.parentId)) c = byId.get(c.parentId);
    return c;
  };
  for (const s of series) {
    if (root(s.categoryId)?.sectionId === s.sectionId) continue;
    const material = s.characteristics.material?.value;
    const slug =
      (material && MATERIAL_CATEGORY[material]) ??
      (s.sectionId === "bath" ? (TILE_NAME.test(s.variants[0]?.name ?? "") ? "plochki-granitogres-i-fayans" : "sanitaren-fayans") : undefined);
    const home = slug ? bySlug.get(slug) : undefined;
    if (home) s.categoryId = home.id;
  }
}
