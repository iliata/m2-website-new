/**
 * „По вид обект“ (DECISIONS.md № 46, 54): кой продукт е подходящ за кой вид обект (дом, офис, училище…).
 *
 * Правилата са в `data/segment-rules.json`, не в кода: така се четат, проверяват и по-късно се сменят от панела.
 * Серия получава вид обект само по доказателство от данните:
 *  - `productType` — видът на продукта е в списъка;
 *  - `durability` — класът на износоустойчивост (решение 2, Фаза 2);
 *  - `category` — категорията или някоя от родителските ѝ (slug);
 *  - `clause` — дума в израза на производителя „подходящ за …“, „сектор: …“ (не в целия текст: „индустриален вид“
 *    на плочка не прави плочката за склад);
 *  - `text` — точен израз в описанието („клас (леко индустриални): 43“).
 * Без доказателство серията няма вид обект. Чисти функции: категориите и правилата идват отвън.
 */
import rulesFile from "@/data/segment-rules.json";
import type { Category, Durability, Series } from "./types";

export const SEGMENT_IDS = ["dom", "ofis", "uchilishta", "zdraveopazvane", "hoteli", "magazini", "sport", "industria"] as const;
export type SegmentId = (typeof SEGMENT_IDS)[number];

export type SegmentRule =
  | { type: "productType"; values: string[]; why: string }
  | { type: "durability"; values: Durability[]; why: string }
  | { type: "category"; values: string[]; why: string }
  | { type: "clause"; words: string[]; why: string }
  | { type: "text"; pattern: string; why: string };

export interface SegmentRules {
  version: number;
  /** Вид обект с по-малко подходящи серии не се показва */
  minSeries: number;
  /** Разделите, от които се взимат продукти */
  sections: string[];
  /** Видове продукти, които не са за меню по обект (первази, сифони, инструменти…) */
  excludeProductTypes: string[];
  clause: { leads: string[]; maxLength: number };
  segments: { id: SegmentId; rules: SegmentRule[] }[];
}

export const segmentRules = rulesFile as unknown as SegmentRules;

/** Описанието като обикновен текст: без HTML, с малки букви и единични интервали */
export function plainText(html: string): string {
  return html
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .toLowerCase()
    .trim();
}

interface Compiled {
  sections: Set<string>;
  excluded: Set<string>;
  lead: RegExp;
  maxLength: number;
  segments: { id: SegmentId; rules: (SegmentRule & { re?: RegExp })[] }[];
}

const compiledCache = new WeakMap<SegmentRules, Compiled>();

function compile(rules: SegmentRules): Compiled {
  const hit = compiledCache.get(rules);
  if (hit) return hit;
  const compiled: Compiled = {
    sections: new Set(rules.sections),
    excluded: new Set(rules.excludeProductTypes),
    lead: new RegExp(`(?<!\\p{L})(?:${rules.clause.leads.join("|")})(?!\\p{L})`, "gu"),
    maxLength: rules.clause.maxLength,
    segments: rules.segments.map((s) => ({
      id: s.id,
      rules: s.rules.map((r) => {
        if (r.type === "clause") return { ...r, re: new RegExp(`(?<!\\p{L})(?:${r.words.join("|")})`, "u") };
        if (r.type === "text") return { ...r, re: new RegExp(r.pattern, "u") };
        return r;
      }),
    })),
  };
  compiledCache.set(rules, compiled);
  return compiled;
}

/**
 * Изразите „за какво е продуктът“ в описанието: текстът след „подходящ за“, „сектор:“ и т.н. до края на изречението.
 * „Не е подходящ за …“ не се брои.
 */
export function suitabilityClauses(text: string, rules: SegmentRules = segmentRules): string[] {
  const { lead, maxLength } = compile(rules);
  const out: string[] = [];
  for (const m of text.matchAll(lead)) {
    const before = text.slice(Math.max(0, m.index - 8), m.index);
    if (/(?:^|[^\p{L}])не\s+(?:(?:е|са)\s+)?$/u.test(before)) continue;
    const rest = text.slice(m.index + m[0].length, m.index + m[0].length + maxLength);
    const end = rest.search(/[.;!?]/);
    const clause = (end < 0 ? rest : rest.slice(0, end)).trim();
    if (clause) out.push(clause);
  }
  return out;
}

export interface SegmentEvidence {
  segment: SegmentId;
  /** Причината за човек (полето `why` на правилото) */
  why: string;
  type: SegmentRule["type"];
}

/**
 * Видовете обекти на една серия и защо. `chain` — категорията на серията и родителите ѝ (slug).
 * Серия извън разделите или с изключен вид няма вид обект.
 */
export function segmentEvidence(series: Pick<Series, "sectionId" | "productType" | "characteristics" | "description">, chain: string[], rules: SegmentRules = segmentRules): SegmentEvidence[] {
  const c = compile(rules);
  if (!c.sections.has(series.sectionId)) return [];
  if (series.productType && c.excluded.has(series.productType)) return [];
  const durability = series.characteristics.durability;
  const sureDurability = durability?.confident ? durability.value : undefined;
  let text: string | undefined;
  let clauses: string[] | undefined;
  const textOf = () => (text ??= plainText(series.description ?? ""));
  const clausesOf = () => (clauses ??= suitabilityClauses(textOf(), rules));
  const out: SegmentEvidence[] = [];
  for (const segment of c.segments) {
    for (const rule of segment.rules) {
      let match = false;
      switch (rule.type) {
        case "productType":
          match = !!series.productType && rule.values.includes(series.productType);
          break;
        case "durability":
          match = !!sureDurability && rule.values.includes(sureDurability);
          break;
        case "category":
          match = rule.values.some((slug) => chain.includes(slug));
          break;
        case "clause":
          match = clausesOf().some((clause) => rule.re!.test(clause));
          break;
        case "text":
          match = rule.re!.test(textOf());
          break;
      }
      if (match) {
        out.push({ segment: segment.id, why: rule.why, type: rule.type });
        break;
      }
    }
  }
  return out;
}

/** Само видовете обекти на серията, в реда на правилата */
export function segmentsOf(series: Pick<Series, "sectionId" | "productType" | "characteristics" | "description">, chain: string[], rules: SegmentRules = segmentRules): SegmentId[] {
  return segmentEvidence(series, chain, rules).map((e) => e.segment);
}

/** Категорията и родителите ѝ (slug) по id, без CategoryTree: ползва се при зареждането на каталога */
export function chainResolver(categories: Category[]): (categoryId: string) => string[] {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const memo = new Map<string, string[]>();
  return (id) => {
    const hit = memo.get(id);
    if (hit) return hit;
    const chain: string[] = [];
    const seen = new Set<string>();
    for (let c = byId.get(id); c && !seen.has(c.id); c = c.parentId ? byId.get(c.parentId) : undefined) {
      seen.add(c.id);
      chain.push(c.slug);
    }
    memo.set(id, chain);
    return chain;
  };
}

/** Записва `segments` върху всяка серия (нов масив от нови обекти; входът не се пипа) */
export function tagSegments(series: Series[], categories: Category[], rules: SegmentRules = segmentRules): Series[] {
  const chainOf = chainResolver(categories);
  return series.map((s) => {
    const segments = segmentsOf(s, chainOf(s.categoryId), rules);
    return segments.length ? { ...s, segments } : s;
  });
}

/** Колко серии има всеки вид обект */
export function segmentCounts(series: Pick<Series, "segments">[]): Record<SegmentId, number> {
  const counts = Object.fromEntries(SEGMENT_IDS.map((id) => [id, 0])) as Record<SegmentId, number>;
  for (const s of series) for (const id of s.segments ?? []) counts[id as SegmentId]++;
  return counts;
}

export const isSegmentId = (value: string | undefined): value is SegmentId => !!value && (SEGMENT_IDS as readonly string[]).includes(value);
