/**
 * Търсенето в браузъра върху статичния индекс (DECISIONS.md № 132). Чисти функции.
 *
 * Една дума от заявката е намерена в серията, ако там е тя самата, нейна съкратена форма (окончанията),
 * неин синоним от речника (content/search-synonyms.ts), изписването ѝ на кирилица/латиница (vrata → врата,
 * грое → groe) или, ако нищо от тези не се среща в каталога, най-близката дума от каталога (ламинта → ламинат).
 * Всички думи трябва да се намерят; ако няма такава серия, показват се най-близките (повечето думи) и това се казва.
 */
import { stopWords, synonymGroups } from "@/content/search-synonyms";
import type { IndexRow, IndexVariant } from "./types";

/** Малки букви, без ударения (Kährs → kahrs), един интервал */
export function normalize(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").normalize("NFC").toLowerCase().replace(/ł/g, "l").replace(/\s+/g, " ").trim();
}

const LATIN_TO_CYR: [string, string][] = [
  ["sht", "щ"], ["zh", "ж"], ["ch", "ч"], ["sh", "ш"], ["ts", "ц"], ["yu", "ю"], ["ya", "я"], ["ia", "ия"],
  ["a", "а"], ["b", "б"], ["v", "в"], ["g", "г"], ["d", "д"], ["e", "е"], ["z", "з"], ["i", "и"], ["y", "й"], ["k", "к"], ["l", "л"],
  ["m", "м"], ["n", "н"], ["o", "о"], ["p", "п"], ["r", "р"], ["s", "с"], ["t", "т"], ["u", "у"], ["f", "ф"], ["h", "х"], ["c", "к"],
  ["w", "в"], ["q", "к"], ["x", "кс"], ["j", "дж"],
];
const CYR_TO_LATIN: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p",
  р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sht", ъ: "a", ь: "y", ю: "yu", я: "ya",
};

/** vrata → врата, laminat → ламинат */
export function toCyrillic(word: string): string {
  let out = "";
  for (let i = 0; i < word.length;) {
    const pair = LATIN_TO_CYR.find(([latin]) => word.startsWith(latin, i));
    out += pair ? pair[1] : word[i];
    i += pair ? pair[0].length : 1;
  }
  return out;
}
/** грое → groe, таркет → tarket */
export const toLatin = (word: string) => [...word].map((ch) => CYR_TO_LATIN[ch] ?? ch).join("");

/**
 * Заявката като думи: „ак 4“, „ac-4“, „ас4“ (с кирилско „с“) → „ac4“; „60 х 60“, „60*60“ → „60x60“;
 * „клас 32“ остава две думи, които се намират в „клас 32“.
 */
export function queryWords(query: string): string[] {
  const text = normalize(query)
    .replace(/(?<![\p{L}\d])(?:ac|ак|ас|aс|аc)[\s-]?([1-6])(?!\d)/gu, "ac$1")
    .replace(/(\d)\s*[xх×*]\s*(?=\d)/gu, "$1x")
    .replace(/[^\p{L}\p{N}.+\s-]/gu, " ");
  const skip = new Set(stopWords);
  return text.split(/\s+/u).filter((word) => word.length >= 2 && !skip.has(word)).slice(0, 8);
}

const groupsOf = new Map<string, string[]>();
for (const group of synonymGroups) {
  const clean = group.map(normalize);
  for (const word of clean) groupsOf.set(word, [...new Set([...(groupsOf.get(word) ?? []), ...clean])]);
}

/** Думата и съкратените ѝ форми с теглото им (българските окончания: врати → врат, ламинати → ламинат) */
function forms(word: string): [string, number][] {
  const out: [string, number][] = [[word, 1]];
  if (/\d/u.test(word)) return out;
  if (word.length >= 5) out.push([word.slice(0, -1), 0.8]);
  if (word.length >= 6) out.push([word.slice(0, -2), 0.7]);
  return out;
}

/** Всичко, което се брои за „тази дума“: тя, синонимите ѝ, другата азбука; с теглото на съвпадението */
export function alternatives(word: string): [string, number][] {
  const out = new Map<string, number>();
  const add = (text: string, weight: number) => {
    if (text.length >= 2 && (out.get(text) ?? 0) < weight) out.set(text, weight);
  };
  const latin = /^[a-z0-9.+-]+$/u.test(word);
  const other = latin ? toCyrillic(word) : toLatin(word);
  for (const [form, weight] of forms(word)) add(form, weight);
  for (const synonym of [...(groupsOf.get(word) ?? []), ...forms(word).flatMap(([form]) => groupsOf.get(form) ?? [])]) add(synonym, 0.9);
  if (other !== word) {
    for (const [form, weight] of forms(other)) add(form, weight * 0.85);
    for (const synonym of groupsOf.get(other) ?? []) add(synonym, 0.8);
  }
  return [...out];
}

/** Редът на серията в индекса за търсене: редът на каталога и допълнителният текст за търсене */
export interface SearchRow extends IndexRow {
  /** думите извън името, марката и вида: колекция, цветове, кодове, категории, всекидневни думи */
  s: string;
  /** кодовете на вариантите и краят на адреса им след адреса на серията (точното търсене по код) */
  cv?: [code: string, tail: string][];
  /** в кой файл с карти е редът (`search-cards.<k>.json`): снимката и подробностите на картата се теглят само за показаните */
  k?: string;
}

/** Картите към редовете от един файл: вариантът, който картата показва, по номера на серията */
export interface SearchCards {
  v: 1;
  cards: Record<string, IndexVariant>;
}

interface Prepared {
  name: string;
  brand: string;
  type: string;
  extra: string;
}
const prepared = new WeakMap<SearchRow, Prepared>();
function fields(row: SearchRow): Prepared {
  let value = prepared.get(row);
  if (!value) {
    value = { name: normalize(row.n), brand: normalize(row.b ?? ""), type: normalize(row.t), extra: row.s };
    prepared.set(row, value);
  }
  return value;
}
const WEIGHT = { name: 10, brand: 8, type: 6, extra: 3 } as const;

/** Разстояние на Дамерау-Левенщайн с горна граница (размяна на две съседни букви е една грешка) */
export function distance(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let before: number[] = [];
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let value = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) value = Math.min(value, before[j - 2] + 1);
      current.push(value);
      if (value < best) best = value;
    }
    if (best > limit) return limit + 1;
    before = previous;
    previous = current;
  }
  return previous[b.length];
}

const vocabularies = new WeakMap<SearchRow[], Map<string, number>>();
/** Думите от имената, марките и видовете в каталога с честотата им (за поправката на грешки) */
function vocabulary(rows: SearchRow[]): Map<string, number> {
  let words = vocabularies.get(rows);
  if (!words) {
    words = new Map();
    for (const row of rows) {
      const { name, brand, type } = fields(row);
      for (const word of new Set(`${name} ${brand} ${type}`.split(/[^\p{L}\p{N}]+/u))) {
        if (word.length >= 4 && !/\d/u.test(word)) words.set(word, (words.get(word) ?? 0) + 1);
      }
    }
    for (const group of synonymGroups) for (const word of group.map(normalize)) if (word.length >= 4 && !word.includes(" ") && !words.has(word)) words.set(word, 1);
    vocabularies.set(rows, words);
  }
  return words;
}

/** Най-близката дума от каталога: една грешка при 4–7 букви, две при 8 и повече */
export function closest(word: string, rows: SearchRow[]): string | undefined {
  if (word.length < 4 || /\d/u.test(word)) return undefined;
  const limit = word.length >= 8 ? 2 : 1;
  let best: [string, number, number] | undefined;
  for (const candidate of [word, /^[a-z]+$/u.test(word) ? toCyrillic(word) : toLatin(word)]) {
    for (const [known, count] of vocabulary(rows)) {
      const d = distance(candidate, known, limit);
      if (d > limit || d === 0) continue;
      if (!best || d < best[1] || (d === best[1] && count > best[2])) best = [known, d, count];
    }
  }
  return best?.[0];
}

/** Съвпадение в началото на дума тежи повече от съвпадение вътре в дума („grohe“ в „Hansgrohe“) */
function at(field: string, text: string): number {
  let index = field.indexOf(text);
  if (index < 0) return 0;
  for (; index >= 0; index = field.indexOf(text, index + 1)) {
    if (index === 0 || !/[\p{L}\p{N}]/u.test(field[index - 1])) return 1;
  }
  return 0.6;
}

function wordScore(row: SearchRow, options: [string, number][]): number {
  const { name, brand, type, extra } = fields(row);
  let best = 0;
  for (const [text, weight] of options) {
    const value = Math.max(at(name, text) * WEIGHT.name, at(brand, text) * WEIGHT.brand, at(type, text) * WEIGHT.type, at(extra, text) * WEIGHT.extra);
    if (value * weight > best) best = value * weight;
  }
  return best;
}
/** Първата дума на заявката обикновено е самото изделие („смесител …“, „врата …“): видът на продукта води */
const TYPE_BONUS = 20;
const typeHit = (row: SearchRow, options: [string, number][]) => options.some(([text]) => at(fields(row).type, text) === 1);

export interface SearchOutcome {
  /** серия → резултат (по-голям = по-напред) */
  scores: Map<string, number>;
  /** думите на заявката след нормализацията */
  words: string[];
  /** поправените думи: написано → намерено в каталога („ламинта“ → „ламинат“) */
  corrected: [from: string, to: string][];
  /** не всички думи са намерени заедно: показани са най-близките */
  partial: boolean;
  /** точно съвпадение с код на продукт: адресът му */
  exact?: string;
}

export function search(rows: SearchRow[], query: string): SearchOutcome {
  const words = queryWords(query);
  const outcome: SearchOutcome = { scores: new Map(), words, corrected: [], partial: false };
  if (!words.length) return outcome;
  const whole = normalize(query);
  const options = words.map((word) => {
    let list = alternatives(word);
    // думата и всичките ѝ варианти ги няма никъде → най-близката дума от каталога
    if (!rows.some((row) => wordScore(row, list) > 0)) {
      const fixed = closest(word, rows);
      if (fixed) {
        outcome.corrected.push([word, fixed]);
        list = alternatives(fixed);
      }
    }
    return list;
  });
  const partial = new Map<string, [number, number]>();
  for (const row of rows) {
    let score = 0;
    let found = 0;
    for (const list of options) {
      const value = wordScore(row, list);
      if (value > 0) found++;
      score += value;
    }
    if (score > 0 && typeHit(row, options[0])) score += TYPE_BONUS;
    const hit = row.cv?.find(([value]) => normalize(value) === whole);
    const code: [string, string] | undefined = hit ? [hit[0], hit[1].startsWith("/") ? hit[1] : row.h + hit[1]]
      : !row.cv && normalize(row.x[0].code) === whole ? [row.x[0].code, row.x[0].h ?? row.h] : undefined;
    if (code) {
      outcome.exact ??= code[1];
      score += 1000;
      found = words.length;
    }
    if (found === words.length) outcome.scores.set(row.id, score);
    else if (found > 0) partial.set(row.id, [found, score]);
  }
  if (!outcome.scores.size && words.length > 1 && partial.size) {
    // няма серия с всички думи: най-близките са тези с най-много намерени думи (поне половината)
    const most = Math.max(...[...partial.values()].map(([found]) => found));
    if (most >= Math.ceil(words.length / 2)) {
      outcome.partial = true;
      for (const [id, [found, score]] of partial) if (found === most) outcome.scores.set(id, score);
    }
  }
  return outcome;
}

/** Колекция в индекса за търсене (DECISIONS.md № 139): име, производител, къде е и колко модела има */
export interface SearchCollection {
  /** „Grohe Essence“ */
  l: string;
  /** производителят: думите му не са име на колекцията */
  b?: string;
  /** името за сравняване, когато е различно от показаното („Trend“ за „Врата Trend“) */
  m?: string;
  /** списъкът, в който е: „Смесители“ */
  c: string;
  h: string;
  n: number;
}

/**
 * Колекциите, чието име е в заявката: всяка дума от името (без производителя) се намира сред думите на заявката,
 * на която и да е азбука („тренд“ → Trend, „зен“ → Zenn). Първо точните съвпадения, после по брой модели.
 */
export function matchCollections(collections: SearchCollection[], query: string, limit = 6): SearchCollection[] {
  const typed = queryWords(query).flatMap((word) => alternatives(word).map(([form]) => form));
  if (!typed.length) return [];
  const hit = (token: string) => {
    let best = 0;
    for (const form of typed) {
      if (form === token) return 2;
      if (form.length >= 3 && token.startsWith(form) && token.length - form.length <= 1) best = 1;
    }
    return best;
  };
  const tokens = (text: string) => normalize(text).split(/[^\p{L}\p{N}.+]+/u).filter(Boolean);
  const found: [SearchCollection, number][] = [];
  for (const collection of collections) {
    const brand = new Set(tokens(collection.b ?? ""));
    // числата в името („Zenn 30“) не са задължителни в заявката
    const name = tokens(collection.m ?? collection.l).filter((token) => !brand.has(token) && !/^\d+$/u.test(token));
    if (!name.length || name.length > 3) continue;
    const scores = name.map(hit);
    if (scores.every((score) => score > 0)) found.push([collection, Math.min(...scores)]);
  }
  return found.sort((a, b) => b[1] - a[1] || b[0].n - a[0].n).slice(0, limit).map(([collection]) => collection);
}
