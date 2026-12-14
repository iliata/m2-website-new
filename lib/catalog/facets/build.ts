/**
 * Редовете на статичния индекс от каталога (DECISIONS.md № 131): картата на серията и стойностите за филтрите.
 * Всичко се чете от данните; каквото го няма, остава без стойност („няма данни“), не се допълва.
 * Работи при сборката и при рисуването на готовите страници (не в браузъра).
 */
import { collectionRules } from "../collection-rules";
import { collectionOf } from "../collections";
import { finishLabels, flagLabels, tileShapeLabels } from "@/content/catalog";
import { plankKindLabels, roomLabels, toneLabels } from "@/content/characteristics";
import { FACET_MIN, facetOrder, facetText, widthBands } from "@/content/filters";
import { segments } from "@/content/segments";
import mappingFile from "@/data/facet-values.json";
import { slugify } from "@/lib/slug";
import { appearance } from "../appearance";
import { FINISH_IDS, finishOf, TILE_SHAPES, tileShapeOf } from "../bath";
import { discoveryKind, discoverySize } from "../discovery";
import { cardImages } from "../images";
import { doorPortrait, presentationFacts, productLayout } from "../presentation";
import { promoOf } from "../price";
import { productTypeOf } from "../product-type";
import { brandSlug, collectionSlug, FLAG_IDS, flagMatch, recommendedRank, TONES, toneOf } from "../query";
import { roomFit, roomsOf } from "../rooms";
import { categoryChain, seriesHref, type CategoryTree } from "../routes";
import type { Category, RoomKey, Series, Tone } from "../types";
import type { FacetDef, FacetOption, IndexRow, IndexVariant } from "./types";

interface AttrFacet {
  attr: string;
  split?: string;
  sections: string[];
  aliases: Record<string, string>;
  skip: string[];
  only?: string[];
  /** когато редът липсва: израз в името на продукта → стойност (само изрично казаното в името) */
  nameRules?: [string, string][];
}
const attrFacets = Object.entries(mappingFile).filter(([key]) => !key.startsWith("_")) as unknown as [string, AttrFacet][];
const ROOMS: RoomKey[] = ["hol", "spalnya", "kabinet", "koridor", "kuhnya", "banya", "terasa"];
const WHITE = /(?<![\p{L}])(?:бял|бяла|бяло|бели|white|bianco|biały|blanco)(?![\p{L}])/iu;
const lead = (role: string) => (role === "product" ? 0 : role === "none" ? 2 : 1);
const capital = (text: string) => text.charAt(0).toLocaleUpperCase("bg") + text.slice(1);
const numberBg = (value: number) => value.toLocaleString("bg-BG", { useGrouping: false, maximumFractionDigits: 2 });

/** Стойностите на една група от таблицата с характеристики, с подредбата от data/facet-values.json */
export function attrValues(config: AttrFacet, raw: string | undefined): string[] {
  if (!raw?.trim()) return [];
  const parts = (config.split ? raw.split(config.split) : [raw]).map((part) => part.trim()).filter(Boolean);
  const out = new Set<string>();
  for (const part of parts) {
    if (config.skip.includes(part)) continue;
    const value = config.aliases[part] ?? part;
    if (config.only && !config.only.includes(value)) continue;
    out.add(capital(value));
  }
  return [...out];
}

/** Размерът на плочката за човек: „60 × 120 см“ (в данните „60/120“, по-малката страна първа) */
function tileSize(series: Series): string | undefined {
  const raw = /^(\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)$/u.exec(series.attributes["Размер на плочите"]?.trim() ?? "");
  if (!raw) return undefined;
  const sides = raw.slice(1).map((part) => Number(part.replace(",", "."))).sort((a, b) => a - b);
  return sides.every((side) => side > 0) ? `${sides.map(numberBg).join(" × ")} см` : undefined;
}

/** Етикетите на стойностите, които идват от данните (марка, колекция, размер…): стойност → надпис */
export type Labels = Record<string, Record<string, string>>;

export interface Built {
  rows: IndexRow[];
  labels: Labels;
}

/**
 * Редовете за списък серии. `order` е мястото на серията в целия каталог (за подредбата при равни други признаци);
 * без него се ползва мястото в подадения списък.
 */
export function buildRows(list: Series[], tree: CategoryTree, orderOf?: (series: Series) => number): Built {
  const chainOf = categoryChain(tree);
  const labels: Labels = {};
  const label = (key: string, value: string, text: string) => {
    (labels[key] ??= {})[value] = text;
    return value;
  };
  const rootOf = (id: string) => tree.root(id)?.id;
  const rows = list.map((series, index): IndexRow => {
    const layout = productLayout(series, tree);
    const kind = discoveryKind(series, tree);
    const base = seriesHref(series, tree);
    const f: Record<string, string[]> = {};
    const put = (key: string, values: (string | undefined)[]) => {
      const clean = [...new Set(values.filter((value): value is string => !!value))];
      if (clean.length) f[key] = clean;
    };
    put("vid", chainOf(series));
    put("razdel", [series.sectionId]);
    // Баня: колекцията и марката от правилата за колекциите (марката е в името и когато полето ѝ е празно)
    const grouped = collectionOf(series, rootOf, collectionRules);
    const brand = series.brand ?? grouped.brand ?? null;
    if (brand) put("marka", [label("marka", brandSlug(brand), brand)]);
    if (grouped.ref) put("kolektsiya", [label("kolektsiya", grouped.ref.key, grouped.ref.label)]);
    else if (series.collection && series.sectionId === "doors") put("kolektsiya", [label("kolektsiya", collectionSlug(series.collection), series.collection)]);
    put("obekt", series.segments ?? []);
    if (series.sectionId === "floors") {
      put("za", FLAG_IDS.map((flag) => {
        const answer = flagMatch(series, flag);
        return answer === "yes" ? flag : answer === "no" ? `-${flag}` : undefined;
      }));
    }
    const marked = roomsOf(series);
    put("pomeshtenie", ROOMS.map((room) => {
      const answer = roomFit(series, room);
      return answer === "yes" ? room : answer === "no" && marked.length ? `-${room}` : undefined;
    }));
    const durability = series.characteristics.durability;
    if (durability?.confident && durability.note) {
      // само изрично записаният клас: „клас 32 · AC4“, „Клас на използване: 33 (…)“, „клас 23 / 32“
      const stated = durability.note.split("·")[0];
      const classes = [...stated.matchAll(/(?<!\d)([2-4][1-4])(?!\d)/gu)].map((match) => match[1]);
      if (/клас/iu.test(stated)) put("klas", classes.map((value) => label("klas", value, `Клас ${value}`)));
      put("ac", [...durability.note.matchAll(/AC\s?([1-6])/giu)].map((match) => label("ac", `ac${match[1]}`, `AC${match[1]}`)));
    }
    const thickness = new Set<number>([
      ...(series.characteristics.thicknessMm?.confident ? series.characteristics.thicknessMm.value : []),
      ...series.variants.flatMap((variant) => variant.format.thicknessMm ?? []),
    ].filter((value) => value > 0));
    put("debelina", [...thickness].map((value) => label("debelina", String(value).replace(".", "-"), `${numberBg(value)} мм`)));
    if (layout === "tiles") {
      const size = tileSize(series);
      if (size) put("razmer", [label("razmer", slugify(size.replace("×", "x")), size)]);
      put("forma", tileShapeOf(series) ?? []);
    }
    if (series.sectionId === "bath") put("pokritie", [finishOf(series)]);
    for (const [key, config] of attrFacets) {
      if (!config.sections.includes(series.sectionId)) continue;
      let values = attrValues(config, series.attributes[config.attr]);
      if (!values.length && config.nameRules) {
        // само когато името казва едно нещо: „окачена … със структура за вграждане“ е двусмислено и остава без стойност
        const named = new Set(config.nameRules.filter(([pattern]) => new RegExp(`(?<![\\p{L}])(?:${pattern})`, "iu").test(series.name)).map(([, value]) => value));
        if (named.size === 1) values = [capital([...named][0])];
      }
      put(key, values.map((value) => label(key, slugify(value), value)));
    }

    const x = series.variants.map((variant): IndexVariant => {
      const product = cardImages(variant, layout, "product");
      const scene = cardImages(variant, layout, "scene");
      const href = seriesHref(series, tree, variant);
      const look = appearance(series, variant);
      const measured = toneOf(variant);
      const named = [variant.colorName, variant.name].filter(Boolean).join(" ");
      // „бял“ в името на цвета е изрично; иначе тонът е измереният от снимката или названият в името
      const tone: Tone | undefined = measured ?? (look.tone === "light" && WHITE.test(named) ? "white" : look.tone);
      const vf: Record<string, string[]> = {};
      if (tone) vf.ton = [tone];
      const looks = [look.wood ? "wood" : undefined, look.stone ? "stone" : undefined].filter((value): value is string => !!value);
      if (looks.length) vf.izgled = looks;
      const promo = variant.isPromo ? promoOf(variant) : null;
      if (promo) vf.promo = ["da"];
      if (layout === "boards") {
        const plank = (variant.plankKind?.confident ? variant.plankKind.value : undefined) ?? (series.characteristics.plankKind?.confident ? series.characteristics.plankKind.value : undefined);
        if (plank) vf.forma = [plank];
        const width = variant.format.widthMm;
        if (width && width > 0) vf.shirina = [widthBands.find((band) => width <= band.max)!.v];
      }
      const size = (kind ? discoverySize(series, variant, kind) : undefined)
        ?? presentationFacts(layout, series, variant).find(([name]) => /размер|широч|дълж/iu.test(name))?.[1];
      const out: IndexVariant = { id: variant.id, code: variant.code, ld: lead(product.lead) as 0 | 1 | 2 };
      if (href !== base) out.h = href;
      if (variant.colorName) out.c = variant.colorName;
      // цената се показва в евро; друга валута в данните няма, а ако дойде, остава „при запитване“, не се преизчислява
      const price = variant.price?.currency === "EUR" ? variant.price : null;
      if (price) out.p = [price.amount, price.unit ?? ""];
      if (price?.from) out.pf = 1;
      if (promo && price) out.op = promo.old.amount;
      if (product.primary) out.im = product.primary;
      if (scene.primary && scene.primary !== product.primary) {
        out.sc = scene.primary;
        if (lead(scene.lead) !== out.ld) out.ls = lead(scene.lead) as 0 | 1 | 2;
      }
      // втората снимка при посочване; при вратите само ако е сцена (не чертеж)
      if (product.secondary && (layout !== "doors" || product.secondaryRole === "scene")) out.hv = product.secondary;
      if (scene.secondary && scene.secondary !== out.hv && (layout !== "doors" || scene.secondaryRole === "scene")) out.hs = scene.secondary;
      if (variant.images[0] && variant.images[0] !== product.primary) out.i0 = variant.images[0];
      if (variant.primaryImage && variant.images.includes(variant.primaryImage)) out.pi = 1;
      const position = doorPortrait(layout, product.primary);
      if (position) out.pos = position;
      if (size) out.z = size;
      if (Object.keys(vf).length) out.f = vf;
      return out;
    });

    const numbers = series.variants.map((variant) => Number(/^item-(\d+)$/u.exec(variant.id)?.[1])).filter((value) => value > 0);
    const row: IndexRow = {
      id: series.id, h: base, n: series.name, t: productTypeOf(series), l: layout, f,
      r: recommendedRank(series), o: orderOf?.(series) ?? index, x,
    };
    if (brand) row.b = brand;
    if (grouped.ref) row.g = grouped.ref.key;
    if (numbers.length) row.d = Math.max(...numbers);
    if (series.variantLabel) row.vl = series.variantLabel;
    if (kind) row.k = kind;
    return row;
  });
  return { rows, labels };
}

const bySlug = (a: FacetOption, b: FacetOption) => a.l.localeCompare(b.l, "bg", { numeric: true });
const numeric = (a: FacetOption, b: FacetOption) => parseFloat(a.l.replace(",", ".")) - parseFloat(b.l.replace(",", "."));

/** Стойностите с постоянен ред и надписи */
const fixedOptions: Record<string, FacetOption[]> = {
  ton: TONES.map((tone) => ({ v: tone, l: toneLabels[tone] })),
  izgled: [{ v: "wood", l: "Дървесен вид" }, { v: "stone", l: "Каменен вид" }],
  promo: [{ v: "da", l: "Само в промоция" }],
  za: FLAG_IDS.map((flag) => ({ v: flag, l: flagLabels[flag] })),
  pomeshtenie: ROOMS.map((room) => ({ v: room, l: roomLabels[room] })),
  obekt: segments.map((segment) => ({ v: segment.id, l: segment.label })),
  pokritie: FINISH_IDS.map((id) => ({ v: id, l: finishLabels[id] })),
  shirina: widthBands.map(({ v, l }) => ({ v, l })),
};
const formOptions: FacetOption[] = [
  ...(Object.keys(plankKindLabels) as (keyof typeof plankKindLabels)[]).map((kind) => ({ v: kind as string, l: plankKindLabels[kind] })),
  ...TILE_SHAPES.map((shape) => ({ v: shape as string, l: tileShapeLabels[shape] })),
];
const VARIANT_KEYS = new Set(["ton", "izgled", "promo", "shirina"]);
const NUMERIC = new Set(["debelina", "klas", "ac", "shirina-krilo", "razmer"]);

/**
 * Групите филтри за един обхват: всяка група, за която в редовете има поне една стойност. Дали групата се показва,
 * решава подборът (engine.run) по дела продукти със стойност. `vid` идва от страницата (подкатегориите ѝ).
 */
export function buildDefs(rows: IndexRow[], labels: Labels, vid: Category[] = []): FacetDef[] {
  const seriesKeys = new Set<string>();
  const variantKeys = new Set<string>();
  for (const row of rows) {
    for (const key of Object.keys(row.f)) seriesKeys.add(key);
    for (const variant of row.x) for (const key of Object.keys(variant.f ?? {})) variantKeys.add(key);
  }
  const defs: FacetDef[] = [];
  for (const key of facetOrder) {
    if (key === "razdel" || key === "kategoria") continue;
    const text = facetText[key];
    const level = variantKeys.has(key) && (VARIANT_KEYS.has(key) || !seriesKeys.has(key)) ? "v" : "s";
    if (!(level === "v" ? variantKeys : seriesKeys).has(key)) continue;
    let options: FacetOption[];
    if (key === "vid") options = vid.map((category) => ({ v: category.slug, l: category.name }));
    else if (key === "forma") options = formOptions;
    else if (fixedOptions[key]) options = fixedOptions[key];
    else options = Object.entries(labels[key] ?? {}).map(([v, l]) => ({ v, l })).sort(NUMERIC.has(key) ? numeric : bySlug);
    if (!options.length) continue;
    const def: FacetDef = { key, label: text.label, level, kind: key === "ton" || key === "pokritie" ? "swatch" : "check", options, min: text.min ?? FACET_MIN };
    if (key === "za") def.mode = "and";
    if (text.unknown) def.unknown = true;
    if (text.help) def.help = text.help;
    defs.push(def);
  }
  return defs;
}
