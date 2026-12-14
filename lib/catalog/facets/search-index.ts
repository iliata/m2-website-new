/**
 * Статичният индекс за търсенето (`/idx/search.json`, DECISIONS.md № 132): по един ред на серия с картата ѝ,
 * малко филтри (раздел, категория, марка, промоция, цена) и думите за търсене. Търсенето се смята в браузъра
 * (lib/catalog/facets/search.ts); сървърът не участва.
 */
import { rooms, roomThe } from "@/content/rooms";
import { cardVariant } from "../query";
import { roomsOf } from "../rooms";
import { type CategoryTree } from "../routes";
import type { Series } from "../types";
import type { IndexVariant } from "./types";
import { buildRows, type Labels } from "./build";
import { normalize, type SearchCards, type SearchCollection, type SearchRow } from "./search";
import { fileOf } from "./files";
import { collectionsWithPages } from "../collection-paths";
import { collectionRules } from "../collection-rules";
import { seriesHref } from "../routes";

export const SEARCH_FILE = "search";
/** Картите на резултатите, по един файл на файл от индекса на категориите: `search-cards.<име>.json` */
export const SEARCH_CARDS = "search-cards";
/** Сериите извън списъците (аксесоари, разпродажба): търсят се, но нямат файл на категория */
const OTHER_CARDS = "x";

const everydayTones = {
  white: "бял бяла бяло бели", light: "светъл светла светло светли", natural: "естествен цвят", grey: "сив сива сиво сиви", dark: "тъмен тъмна тъмно тъмни",
};

/** Думите, с които хората описват продукта, когато ги няма в името (от сигурните данни на серията) */
function everyday(series: Series): string[] {
  const values = roomsOf(series).map((id) => `${rooms.find((room) => room.id === id)?.label} ${roomThe[id]}`);
  const facts = series.characteristics;
  if (series.sectionId === "floors") values.push("под подове настилка");
  if (series.sectionId === "doors") values.push("врата врати");
  if (series.sectionId === "walls") values.push("стена стени облицовка");
  if (series.sectionId === "bath") values.push("баня банята");
  // плочките са облицовка за стена и под: така ги търсят хората, а в името е само серията и размерът
  if (series.attributes["Размер на плочите"]) values.push("плочки плочка облицовка стена стени под");
  if (series.sectionId === "doors" && series.attributes["Стъкло"]) values.push("стъкло със стъкло остъклена");
  if (facts.material?.confident && facts.material.value === "parquet") values.push("дървен дървена дърво");
  if (facts.underfloorHeating?.confident && facts.underfloorHeating.value) values.push("подово отопление");
  if (facts.moisture?.confident && facts.moisture.value === "bathroom") values.push("водоустойчив водоустойчива");
  if (facts.durability?.confident && facts.durability.note) values.push(facts.durability.note.split("·").slice(0, 2).join(" ").replace(/AC\s?(\d)/giu, "ac$1"));
  for (const variant of series.variants) if (variant.tone?.confident) values.push(everydayTones[variant.tone.value]);
  for (const name of ["Покритие", "Монтаж", "Материал", "Функции", "Форма", "Цвят", "Стъкло", "Начин на отваряне", "Вид на крилото"]) {
    const value = series.attributes[name];
    if (value && value.length <= 160) values.push(value);
  }
  const size = /^(\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)$/u.exec(series.attributes["Размер на плочите"]?.trim() ?? "");
  if (size) values.push(`${size[1]}x${size[2]} ${size[2]}x${size[1]}`);
  return values;
}

export interface SearchFile {
  v: 1;
  rows: SearchRow[];
  labels: Labels;
  /** колекциите: показват се първи, когато името им е в заявката (DECISIONS.md № 139) */
  cols: SearchCollection[];
}

/** Колекциите за търсенето: групите със своя страница (Баня) и сериите с поне `minModels` варианта */
function searchCollections(all: Series[], tree: CategoryTree): SearchCollection[] {
  const out: SearchCollection[] = collectionsWithPages(tree, all).collections.map(({ collection, href }) => ({
    l: collection.label, ...(collection.brand ? { b: collection.brand } : {}), c: tree.get(collection.categoryId)?.name ?? "", h: href, n: collection.members.length,
  }));
  for (const series of all) {
    if (series.unlisted || series.variants.length < collectionRules.minModels) continue;
    const root = tree.root(series.categoryId);
    if (!root) continue;
    // вратите се казват „Врата Trend“: името на колекцията е без общата дума
    const bare = series.collection ?? series.name.replace(/^Врата\s+/u, "");
    const match = bare !== series.name ? { m: bare } : {};
    out.push({ l: series.name, ...(series.brand ? { b: series.brand } : {}), ...match, c: root.name, h: seriesHref(series, tree), n: series.variants.length });
  }
  return out;
}

export function buildSearchRows(all: Series[], tree: CategoryTree): SearchFile {
  // търси се във всичко, което има страница в сайта (и аксесоарите извън списъците)
  const built = buildRows(all, tree);
  const labels: Labels = { marka: built.labels.marka ?? {}, kategoria: {} };
  const rows = built.rows.map((row, index): SearchRow => {
    const series = all[index];
    const root = tree.root(series.categoryId);
    const chain: string[] = [];
    for (let node = tree.get(series.categoryId); node; node = node.parentId ? tree.get(node.parentId) : undefined) chain.push(node.name);
    const lead = cardVariant(series);
    const shown = row.x.find((variant) => variant.id === lead.id) ?? row.x[0];
    const f: Record<string, string[]> = { razdel: row.f.razdel ?? [] };
    if (root) {
      f.kategoria = [root.slug];
      labels.kategoria[root.slug] = root.name;
    }
    if (row.f.marka) f.marka = row.f.marka;
    // картата носи един вариант, само с това, което се вижда: цената „от“ на серията и дали има промоция
    const variant: IndexVariant = { id: shown.id, code: shown.code, ld: shown.ld };
    if (shown.h) variant.h = shown.h;
    if (shown.c) variant.c = shown.c;
    if (shown.im) variant.im = shown.im;
    if (shown.pos) variant.pos = shown.pos;
    if (shown.z) variant.z = shown.z;
    if (series.priceFrom?.currency === "EUR") variant.p = [series.priceFrom.amount, series.priceFrom.unit ?? ""];
    if (series.priceFrom?.from) variant.pf = 1;
    if (shown.op !== undefined && shown.p && variant.p && shown.p[0] === variant.p[0]) variant.op = shown.op;
    if (row.x.some((item) => item.f?.promo)) variant.f = { promo: ["da"] };
    const known = new Set(normalize(`${row.n} ${row.b ?? ""} ${row.t}`).split(/[^\p{L}\p{N}.+-]+/u));
    const extra = new Set<string>();
    const texts = [series.collection ?? "", ...chain, ...everyday(series), ...series.variants.flatMap((item) => [item.name, item.colorName ?? "", item.code])];
    for (const word of normalize(texts.join(" ")).split(/[^\p{L}\p{N}.+-]+/u)) if (word.length >= 2 && !known.has(word)) extra.add(word);
    const out: SearchRow = { id: row.id, h: row.h, n: row.n, t: row.t, l: row.l, f, r: [], o: index, x: [variant], s: [...extra].join(" ") };
    if (row.b) out.b = row.b;
    out.k = fileOf(series, tree) ?? OTHER_CARDS;
    if (series.variants.length > 1) {
      out.vc = series.variants.length;
      if (row.vl) out.vl = row.vl;
      // кодовете на вариантите: точното търсене по код води на самия вариант (адресът е този на серията + цвета)
      out.cv = row.x.map((item) => [item.code, item.h && item.h.startsWith(row.h) ? item.h.slice(row.h.length) : item.h ?? ""]);
    }
    return out;
  });
  return { v: 1, rows, labels, cols: searchCollections(all, tree) };
}

/**
 * Индексът за търсене на две части, за да е малко първото теглене на телефон: главният файл носи само това, с което се
 * търси, филтрира, брои и подрежда (име, марка, вид, думи, кодове, цена, промоция), а снимката и подробностите на
 * картата са във файлове по категории и се теглят само за резултатите на екрана.
 */
export function splitSearch(file: SearchFile): { main: SearchFile; cards: Map<string, SearchCards> } {
  const cards = new Map<string, SearchCards>();
  const rows = file.rows.map((row): SearchRow => {
    const shown = row.x[0];
    const name = row.k ?? OTHER_CARDS;
    const part = cards.get(name) ?? { v: 1 as const, cards: {} };
    part.cards[row.id] = shown;
    cards.set(name, part);
    const slim: IndexVariant = { id: shown.id, code: "", ld: shown.ld };
    if (shown.p) slim.p = shown.p;
    if (shown.pf) slim.pf = shown.pf;
    if (shown.op !== undefined) slim.op = shown.op;
    if (shown.f) slim.f = shown.f;
    return { ...row, k: name, x: [slim] };
  });
  return { main: { ...file, rows }, cards };
}
/** Имената на файловете с карти (без разширение) */
export const searchCardFiles = (file: SearchFile): string[] => [...new Set(file.rows.map((row) => `${SEARCH_CARDS}.${row.k ?? OTHER_CARDS}`))].sort();
