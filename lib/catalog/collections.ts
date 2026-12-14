/**
 * Колекциите в каталога (DECISIONS.md № 139): слой за показване ВЪТРЕ в категориите на стария сайт. Категориите не
 * се пипат; колекцията само подрежда продуктите на една категория.
 *
 * Какво е колекция, по данните:
 *  - серия с няколко варианта (подове, стени, навън, вратите) вече Е колекцията: моделите ѝ са вариантите, а
 *    страницата ѝ е страницата на серията. Тук за нея няма нищо за смятане;
 *  - в Баня всеки продукт е отделна серия с един вариант, затова колекцията е ниво НАД продукта: продуктите на една
 *    марка с едно и също име на серия в една подкатегория („Grohe Essence“ в „Смесители“).
 *      · плочките носят колекцията в полето си от стария сайт;
 *      · санитарията я носи само в името си: думата след марката („Hansgrohe Talis E смесител…“). Името се приема
 *        само ако е в списъка с познати имена за тази марка (data/collections.json), а списъкът се извежда от
 *        данните: дума, която стои на това място при поне `minEvidence` продукта на марката.
 * Нищо не се отгатва: продукт без марка в името, без познато име или с име на две марки остава без колекция и влиза
 * в списъка за преглед (панелът: Каталог → Колекции).
 *
 * Чисти функции, без каталога: ползват ги индексът за филтрите, страниците, отчетът и панелът.
 */
import { slugify } from "@/lib/slug";
import type { Series } from "./types";

export interface CollectionRules {
  version: number;
  /** от колко модела нагоре групата се показва като колекция; под това продуктът е обикновена карта */
  minModels: number;
  /** при колко продукта на марката дума след името ѝ се приема за име на колекция */
  minEvidence: number;
  /** категориите от първо ниво, в които колекцията идва от полето на продукта */
  fieldRoots: string[];
  /** категориите от първо ниво, в които колекцията се чете от името по списъка с познати имена */
  nameRoots: string[];
  /** марките, които се търсят в името (и когато полето за марка е празно) */
  brands: string[];
  /** думи между марката и името на колекцията, които се прескачат */
  skipWords: string[];
  /** думи на това място, които не са име на колекция */
  stopWords: string[];
  /** първа дума на име от две думи („The Gap“) */
  joinWords: string[];
  /** правописни варианти в данните: марка → грешно изписване → име */
  aliases: Record<string, Record<string, string>>;
  /** познатите имена на колекции по марка */
  names: Record<string, string[]>;
  /** ръчно: id на серия → „Марка|Име“ или „-“ (без колекция) */
  assign: Record<string, string>;
}

export type CollectionSource = "field" | "name" | "start" | "manual";
/** защо продуктът няма колекция */
export type NoCollection = "no-brand" | "no-name" | "ambiguous" | "none";

export interface CollectionRef {
  /** ключът в адреса и във филтъра: марка и име, слети */
  key: string;
  brand: string;
  name: string;
  /** „Grohe Essence“ */
  label: string;
  source: CollectionSource;
}

export interface Detected {
  ref?: CollectionRef;
  /** марката, намерена в името, когато полето за марка е празно */
  brand?: string;
  reason?: NoCollection;
  /** думата на мястото на колекцията, когато не е позната (за прегледа) */
  candidate?: string;
}

const low = (text: string) => text.toLocaleLowerCase("bg");
const clean = (token: string) => token.replace(/^[("'„`]+|[)"'“`,;:]+$/gu, "");
const isCode = (token: string) => (token.match(/\d/gu) ?? []).length >= 4;
const LATIN = /^[A-Za-z][A-Za-z0-9.+'’-]*$/u;

export const collectionKeyOf = (brand: string, name: string) => slugify(`${brand} ${name}`);

const refOf = (brand: string, name: string, source: CollectionSource): CollectionRef =>
  ({ key: collectionKeyOf(brand, name), brand, name, label: brand ? `${brand} ${name}` : name, source });

interface Prepared {
  brands: { name: string; tokens: string[] }[];
  skip: Set<string>;
  join: Set<string>;
  /** марка → имената с думите им, най-дългите първи */
  names: Map<string, { name: string; tokens: string[] }[]>;
  aliases: Map<string, Map<string, string>>;
}

const cache = new WeakMap<CollectionRules, Prepared>();
function prepare(rules: CollectionRules): Prepared {
  let ready = cache.get(rules);
  if (!ready) {
    ready = {
      brands: [...rules.brands].sort((a, b) => b.length - a.length).map((name) => ({ name, tokens: low(name).split(" ") })),
      skip: new Set(rules.skipWords.map(low)),
      join: new Set(rules.joinWords.map(low)),
      names: new Map(Object.entries(rules.names).map(([brand, names]) =>
        [brand, [...names].sort((a, b) => b.length - a.length).map((name) => ({ name, tokens: low(name).split(" ") }))])),
      aliases: new Map(Object.entries(rules.aliases).map(([brand, map]) => [brand, new Map(Object.entries(map).map(([from, to]) => [low(from), to]))])),
    };
    cache.set(rules, ready);
  }
  return ready;
}

/** Марката в името и думите след нея, с прескочени кодове и служебни думи */
function split(name: string, brandField: string | null, rules: CollectionRules): { brand?: string; rest: string[] } {
  const ready = prepare(rules);
  const tokens = name.split(/\s+/u).map(clean).filter(Boolean);
  const lower = tokens.map(low);
  let brand: string | undefined;
  let from = 0;
  search: for (let index = 0; index < lower.length; index++) {
    for (const item of ready.brands) {
      if (item.tokens.every((token, offset) => lower[index + offset] === token)) {
        brand = item.name;
        from = index + item.tokens.length;
        break search;
      }
    }
  }
  if (!brand && brandField && rules.brands.includes(brandField)) brand = brandField;
  const rest = tokens.slice(from);
  const brandTokens = new Set(ready.brands.flatMap((item) => item.tokens));
  while (rest.length && (isCode(rest[0]) || ready.skip.has(low(rest[0])) || (brand && brandTokens.has(low(rest[0])) && low(brand).split(" ").includes(low(rest[0]))))) rest.shift();
  return { brand, rest };
}

/** Думата (или двете думи) на мястото на колекцията: само латиница, преди първата българска дума */
function candidateOf(rest: string[], rules: CollectionRules): string | undefined {
  const first = rest[0];
  if (!first || !LATIN.test(first)) return undefined;
  if (prepare(rules).join.has(low(first)) && rest[1] && LATIN.test(rest[1])) return `${first} ${rest[1]}`;
  return first;
}

function known(rest: string[], brand: string, rules: CollectionRules): string | undefined {
  const ready = prepare(rules);
  const alias = ready.aliases.get(brand)?.get(low(rest[0] ?? ""));
  if (alias) return alias;
  const lower = rest.slice(0, 4).map(low);
  return ready.names.get(brand)?.find((item) => item.tokens.every((token, index) => lower[index] === token))?.name;
}

/** Колекцията от името на продукта, по списъка с познати имена */
export function detect(name: string, brandField: string | null, rules: CollectionRules): Detected {
  const { brand, rest } = split(name, brandField, rules);
  if (brand) {
    const found = known(rest, brand, rules);
    if (found) return { ref: refOf(brand, found, "name"), brand };
    return { brand, reason: "no-name", candidate: candidateOf(rest, rules) };
  }
  // без марка в името: името започва с познато име на колекция, което има само една марка
  const owners = rules.brands.flatMap((item) => {
    const found = known(rest, item, rules);
    return found ? [[item, found] as const] : [];
  });
  if (owners.length === 1) return { ref: refOf(owners[0][0], owners[0][1], "start"), brand: owners[0][0] };
  return { reason: owners.length > 1 ? "ambiguous" : "no-brand", candidate: candidateOf(rest, rules) };
}

/** Категорията от първо ниво на серията: подава я дървото на категориите */
export type RootOf = (categoryId: string) => string | undefined;

/** Колекцията на една серия от Баня (или защо няма). За сериите извън `fieldRoots`/`nameRoots` връща „none“. */
export function collectionOf(series: Pick<Series, "id" | "name" | "brand" | "collection" | "categoryId" | "collectionRef">, rootOf: RootOf, rules: CollectionRules): Detected {
  const manual = series.collectionRef ?? rules.assign[series.id];
  const root = rootOf(series.categoryId);
  const inScope = !!root && (rules.fieldRoots.includes(root) || rules.nameRoots.includes(root));
  if (manual !== undefined && inScope) {
    if (manual === "-") return { reason: "none" };
    const [brand, ...name] = manual.split("|");
    if (brand && name.length) return { ref: refOf(brand.trim(), name.join("|").trim(), "manual"), brand: brand.trim() };
  }
  if (!inScope) return { reason: "none" };
  if (rules.fieldRoots.includes(root)) {
    if (series.collection) return { ref: refOf(series.brand ?? "", series.collection, "field") };
    return { reason: "no-name" };
  }
  return detect(series.name, series.brand, rules);
}

/** Имената за списъка: думите след марката, които се срещат при поне `minEvidence` продукта (за `--suggest`) */
export function suggestNames(list: Pick<Series, "name" | "brand">[], rules: CollectionRules): Record<string, { name: string; count: number }[]> {
  const stop = new Set(rules.stopWords.map(low));
  const counts = new Map<string, Map<string, Map<string, number>>>();
  for (const series of list) {
    const { brand, rest } = split(series.name, series.brand, rules);
    if (!brand) continue;
    const raw = candidateOf(rest, rules);
    if (!raw) continue;
    const alias = prepare(rules).aliases.get(brand)?.get(low(raw));
    const spelled = alias ?? raw;
    if (stop.has(low(spelled))) continue;
    const forms = ((counts.get(brand) ?? counts.set(brand, new Map()).get(brand)!).get(low(spelled))
      ?? counts.get(brand)!.set(low(spelled), new Map()).get(low(spelled))!);
    forms.set(spelled, (forms.get(spelled) ?? 0) + 1);
  }
  const out: Record<string, { name: string; count: number }[]> = {};
  for (const [brand, words] of counts) {
    out[brand] = [...words.values()].map((forms) => {
      const count = [...forms.values()].reduce((sum, n) => sum + n, 0);
      // най-честото изписване в данните е името за показване
      const name = [...forms].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
      return { name, count };
    }).filter((item) => item.count >= rules.minEvidence).sort((a, b) => a.name.localeCompare(b.name, "en"));
  }
  return out;
}

export interface Collection extends CollectionRef {
  /** категорията, в чийто списък е колекцията */
  categoryId: string;
  members: Series[];
}

export interface CollectionReport {
  /** колекциите с поне `minModels` модела, по категория на списъка */
  collections: Collection[];
  /** колекцията на всяка серия, която е в колекция с поне `minModels` модела */
  bySeries: Map<string, Collection>;
  /** продукти с име на колекция, но сами в категорията си (показват се като обикновена карта) */
  single: Series[];
  /** без колекция: за преглед */
  review: { series: Series; reason: NoCollection; brand?: string; candidate?: string }[];
}

/** Групите за списък серии: колекция = една марка, едно име, една категория */
export function groupCollections(list: Series[], rootOf: RootOf, rules: CollectionRules): CollectionReport {
  const groups = new Map<string, Collection>();
  const review: CollectionReport["review"] = [];
  for (const series of list) {
    if (series.unlisted) continue;
    const found = collectionOf(series, rootOf, rules);
    if (!found.ref) {
      if (found.reason && found.reason !== "none") review.push({ series, reason: found.reason, brand: found.brand, candidate: found.candidate });
      continue;
    }
    const id = `${series.categoryId}|${found.ref.key}`;
    const group = groups.get(id) ?? groups.set(id, { ...found.ref, categoryId: series.categoryId, members: [] }).get(id)!;
    group.members.push(series);
  }
  const collections: Collection[] = [];
  const bySeries = new Map<string, Collection>();
  const single: Series[] = [];
  for (const group of groups.values()) {
    if (group.members.length >= rules.minModels) {
      collections.push(group);
      for (const member of group.members) bySeries.set(member.id, group);
    } else single.push(...group.members);
  }
  return { collections, bySeries, single, review };
}

/** Общите стойности на моделите в колекцията: ред влиза само ако всички модели го имат с една и съща стойност */
export function sharedAttributes(members: Pick<Series, "attributes">[], skip: readonly string[] = []): [string, string][] {
  const first = members[0]?.attributes ?? {};
  return Object.entries(first).filter(([key, value]) => value.trim() && !skip.includes(key) && members.every((member) => member.attributes[key] === value));
}
