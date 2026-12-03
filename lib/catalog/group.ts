/**
 * Серия → Варианти (решение 1, Фаза 2): серия = марка + колекция + материал; вариантите се различават
 * по цвят и размер. Съмнителните групирания са с groupingConfident: false и отиват за преглед.
 */
import type { SectionId } from "@/config/sections";
import { slugify } from "@/lib/slug";
import {
  brandName,
  colorNameFrom,
  durabilityFrom,
  formatFrom,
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

/** Етикет на бутона за размер: „270 × 2200 мм · 11 мм“ */
export function formatLabel(f: Format): string | null {
  const len = f.lengthRangeMm ? `${n(f.lengthRangeMm[0])}–${n(f.lengthRangeMm[1])}` : f.lengthMm ? n(f.lengthMm) : null;
  const size = f.widthMm && len ? `${n(f.widthMm)} × ${len} мм` : null;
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

interface Draft {
  key: string;
  sectionId: SectionId;
  brand: string | null;
  collection: string | null;
  material?: Fact<Material>;
  products: Product[];
  confident: boolean;
  note?: string;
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

const cheaper = (a: Price | null, b: Price | null) => (!a ? b : !b ? a : b.amount < a.amount ? b : a);

export function buildSeries(
  products: Product[],
  _categories: Category[],
  hints: Record<string, CollectionHint> = {},
): { series: Series[]; excluded: { id: string; name: string; reason: string }[] } {
  const excluded: { id: string; name: string; reason: string }[] = [];
  const drafts = new Map<string, Draft>();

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
    const brand = brandName(prod.brand ?? prod.attributes["Производител"]);
    const rich = RICH_SECTIONS.includes(sectionId);
    const hint = hints[prod.id];
    const fromData = prod.attributes["Колекция"]?.trim() || null;
    const fromAi = !fromData && rich && hint && hintFitsName(hint.collection, prod.name) ? hint : undefined;
    const rawCollection = fromData ?? fromAi?.collection ?? null;

    let key: string;
    let confident = true;
    let note: string | undefined;
    if (rich && rawCollection) {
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
    const d = drafts.get(key) ?? {
      key,
      sectionId,
      brand,
      collection: rawCollection ? cleanCollection(rawCollection) : null,
      material,
      products: [],
      confident,
      ...(note ? { note } : {}),
    };
    if (!confident) d.confident = false;
    if (note && !d.note) d.note = note;
    d.products.push(prod);
    drafts.set(key, d);
  }

  const usedSlugs = new Set<string>();
  const series: Series[] = [];
  for (const d of drafts.values()) {
    const rich = RICH_SECTIONS.includes(d.sectionId);
    const first = d.products[0];
    const name =
      d.collection && rich
        ? [d.brand, d.collection].filter(Boolean).join(" ")
        : first.name.charAt(0) + first.name.slice(1).toLowerCase();

    const variants: Variant[] = d.products.map((prod) => {
      const format = formatFrom(prod.name, prod.attributes);
      return {
        id: prod.id,
        slug: prod.slug,
        code: prod.code,
        name: prod.name,
        colorName: rich && d.collection ? colorNameFrom(prod.name, d.brand, d.collection) : null,
        format,
        formatLabel: formatLabel(format),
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

    let slug = slugify(name) || first.slug;
    if (usedSlugs.has(slug)) slug = `${slug}-${slugify(d.material?.value ?? first.id)}`;
    let i = 2;
    while (usedSlugs.has(slug)) slug = `${slug.replace(/-\d+$/, "")}-${i++}`;
    usedSlugs.add(slug);

    const description = d.products.map((x) => x.description).sort((a, b) => b.length - a.length)[0] ?? "";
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
      attributes: rich ? {} : first.attributes,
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
