/**
 * Редовете на каталога в панела: серията от източника, записът на сайта върху нея, пропуските в данните, филтрите
 * на списъка и редакцията на едро. Чисти функции (тестват се без сървър); зареждането е в view.ts.
 */
import { catalogAdminText as t } from "@/content/admin-catalog";
import type { SectionId } from "@/config/sections";
import { leadSentence } from "@/lib/catalog/description";
import { cardImages, leadVariant } from "@/lib/catalog/images";
import type { ProductLayout } from "@/lib/catalog/presentation";
import { FLAG_IDS, flagMatch } from "@/lib/catalog/query";
import { normalize } from "@/lib/catalog/search";
import { applyFields, type SiteSeriesFields } from "@/lib/catalog/site-fields";
import type { Category, Series, Variant } from "@/lib/catalog/types";
import type { BulkChange } from "../store/types";
import { DURABILITIES, MOISTURES, ROOMS, diffFields, mergeFields, type EditorTab, type FieldDiff } from "./fields";
import type { SeriesSiteRecord } from "./types";

/* ───────────────────────── Пропуски (екран „Качество“) ───────────────────────── */

export const PROBLEM_KINDS = ["price", "image", "label", "summary", "filters", "alt", "scene"] as const;
export type ProblemKind = (typeof PROBLEM_KINDS)[number];
export const isProblemKind = (v: string): v is ProblemKind => (PROBLEM_KINDS as readonly string[]).includes(v);

/** Кой раздел на редактора и кое поле поправя пропуска („Поправи следващия“) */
export const problemFix: Record<ProblemKind, { tab: EditorTab; field: string }> = {
  price: { tab: "varianti", field: "prices" },
  image: { tab: "snimki", field: "images" },
  label: { tab: "osnovno", field: "productType" },
  summary: { tab: "osnovno", field: "summary" },
  filters: { tab: "filtri", field: "filters" },
  alt: { tab: "snimki", field: "alt" },
  scene: { tab: "snimki", field: "role" },
};

const leadCache = new WeakMap<Series, boolean>();
/** Има ли описанието от източника първо изречение, което сайтът показва като кратко описание */
function hasSourceLead(source: Series): boolean {
  let known = leadCache.get(source);
  if (known === undefined) {
    known = !!leadSentence(source.description);
    leadCache.set(source, known);
  }
  return known;
}

/**
 * Пропуските на една серия, както я вижда сайтът след публикуваното (effective):
 * - price: вариант без базова цена от източника (сайтът показва „Цена при запитване“);
 * - image: серията няма нито една снимка;
 * - label: няма етикет за вида продукт;
 * - summary: няма кратко описание от панела и описанието от източника не дава първо изречение;
 * - filters: под без попълнена издръжливост, влага или подово отопление (филтрите в каталога го броят „без данни“);
 * - alt: водещата снимка няма написан alt текст (сайтът слага автоматичен);
 * - scene: водещата снимка е само „в интериор“: няма снимка на самия продукт.
 */
export function problemsOf(source: Series, effective: Series, layout?: ProductLayout): ProblemKind[] {
  const out: ProblemKind[] = [];
  if (effective.variants.some((v) => !v.price)) out.push("price");
  const lead = leadVariant(effective.variants, layout);
  const pictures = lead ? cardImages(lead, layout) : { lead: "none" as const, primary: undefined };
  if (!pictures.primary) out.push("image");
  if (!effective.productType?.trim()) out.push("label");
  if (!effective.variants[0]?.lead && !hasSourceLead(source)) out.push("summary");
  if (effective.sectionId === "floors" && FLAG_IDS.some((flag) => flagMatch(effective, flag) === "unknown")) out.push("filters");
  if (pictures.primary && !lead?.imageAlts?.[pictures.primary]) out.push("alt");
  if (pictures.primary && pictures.lead === "scene") out.push("scene");
  return out;
}

/* ───────────────────────── Редове ───────────────────────── */

export interface CatalogRow {
  /** серията от източника, без полетата на сайта */
  series: Series;
  /** с публикуваните полета на сайта (скритите варианти ги няма) */
  effective: Series;
  record: SeriesSiteRecord | null;
  visible: boolean;
  hasDraft: boolean;
  problems: ProblemKind[];
  /** категорията на сайта и родителите ѝ (id) */
  categoryIds: string[];
  /** вариантът, намерен по точен код */
  codeHit?: Variant;
}

export function recordIndex(records: SeriesSiteRecord[]) {
  const byKey = new Map(records.map((r) => [r.key, r]));
  const byCode = new Map<string, SeriesSiteRecord>();
  for (const r of records) for (const code of r.codes) if (!byCode.has(code)) byCode.set(code, r);
  return (series: Series): SeriesSiteRecord | null => {
    const direct = byKey.get(series.id);
    if (direct) return direct;
    for (const v of series.variants) {
      const hit = byCode.get(v.code);
      if (hit) return hit;
    }
    return null;
  };
}

export function buildRow(series: Series, record: SeriesSiteRecord | null, categories: Category[], parents: (id: string) => string[], layout?: ProductLayout): CatalogRow {
  const published = record?.published ?? {};
  const effective = record && Object.keys(published).length ? applyFields(series, published, categories) : series;
  return {
    series,
    effective,
    record,
    visible: published.visible !== false,
    hasDraft: !!record?.draft,
    problems: problemsOf(series, effective, layout),
    categoryIds: parents(effective.categoryId),
  };
}

/* ───────────────────────── Филтрите на списъка ───────────────────────── */

export const PAGE_SIZE = 50;

export interface ListParams {
  q: string;
  razdel: SectionId | "";
  kategoria: string;
  marka: string;
  vidimost: "" | "da" | "ne";
  /** "any" = какъвто и да е пропуск без alt текста (той се брои отделно) */
  problem: "" | "any" | ProblemKind;
  chernova: boolean;
  page: number;
}

export type RawParams = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const SECTION_IDS: SectionId[] = ["floors", "walls", "doors", "bath", "outdoor", "pro"];

export function readListParams(raw: RawParams): ListParams {
  const problem = one(raw.problem);
  const vid = one(raw.vidimost);
  const razdel = one(raw.razdel) as SectionId;
  return {
    q: one(raw.q).trim().slice(0, 80),
    razdel: SECTION_IDS.includes(razdel) ? razdel : "",
    kategoria: one(raw.kategoria).slice(0, 80),
    marka: one(raw.marka).slice(0, 80),
    vidimost: vid === "da" || vid === "ne" ? vid : "",
    problem: problem === "any" || isProblemKind(problem) ? problem : "",
    chernova: one(raw.chernova) === "1",
    page: Math.max(1, Number.parseInt(one(raw.page), 10) || 1),
  };
}

export function listHref(p: Partial<ListParams>, base = "/admin/katalog/serii"): string {
  const q = new URLSearchParams();
  if (p.q) q.set("q", p.q);
  if (p.razdel) q.set("razdel", p.razdel);
  if (p.kategoria) q.set("kategoria", p.kategoria);
  if (p.marka) q.set("marka", p.marka);
  if (p.vidimost) q.set("vidimost", p.vidimost);
  if (p.problem) q.set("problem", p.problem);
  if (p.chernova) q.set("chernova", "1");
  if (p.page && p.page > 1) q.set("page", String(p.page));
  const s = q.toString();
  return s ? `${base}?${s}` : base;
}

export const hasListFilters = (p: ListParams) => !!(p.q || p.razdel || p.kategoria || p.marka || p.vidimost || p.problem || p.chernova);

/** „Има пропуск“ без вид: всичко освен alt текста, който липсва почти навсякъде и се брои отделно */
export const ANY_PROBLEM: ProblemKind[] = PROBLEM_KINDS.filter((k) => k !== "alt");

export function filterRows(rows: CatalogRow[], p: ListParams): CatalogRow[] {
  const code = p.q;
  // точен код: сравнява се като текст, водещите нули се пазят („00123“ не намира „123“)
  if (code) {
    const exact: CatalogRow[] = [];
    for (const r of rows) {
      const hit = r.series.variants.find((v) => v.code === code);
      if (hit) exact.push({ ...r, codeHit: hit });
    }
    if (exact.length) return exact;
  }
  const words = normalize(p.q).split(" ").filter(Boolean);
  return rows.filter((r) => {
    if (p.razdel && r.effective.sectionId !== p.razdel) return false;
    if (p.kategoria && !r.categoryIds.includes(p.kategoria)) return false;
    if (p.marka && (r.series.brand ?? "") !== (p.marka === "-" ? "" : p.marka)) return false;
    if (p.vidimost && (p.vidimost === "da") !== r.visible) return false;
    if (p.chernova && !r.hasDraft) return false;
    if (p.problem === "any" && !r.problems.some((k) => ANY_PROBLEM.includes(k))) return false;
    if (p.problem && p.problem !== "any" && !r.problems.includes(p.problem)) return false;
    if (words.length) {
      const hay = normalize(`${r.series.name} ${r.series.brand ?? ""}`);
      if (!words.every((w) => hay.includes(w))) return false;
    }
    return true;
  });
}

export function problemCounts(rows: CatalogRow[]): Record<ProblemKind, number> {
  const out = Object.fromEntries(PROBLEM_KINDS.map((k) => [k, 0])) as Record<ProblemKind, number>;
  for (const r of rows) for (const k of r.problems) out[k]++;
  return out;
}

/* ───────────────────────── Редакция на едро ───────────────────────── */

export const BULK_FIELDS = ["visible", "productType", "categoryId", "durability", "moisture", "underfloorHeating", "rooms"] as const;
export type BulkField = (typeof BULK_FIELDS)[number];
export const isBulkField = (v: string): v is BulkField => (BULK_FIELDS as readonly string[]).includes(v);

/** Избраното поле и стойност → промяната. Позволени са само полета на сайта; друго поле се отказва. */
export function bulkPatch(field: string, values: string[], categories: Category[]): { patch: Partial<SiteSeriesFields> } | { error: string } {
  const e = t.bulk.errors;
  const value = (values[0] ?? "").trim();
  if (!isBulkField(field)) return { error: e.field };
  if (field === "visible") {
    if (value !== "show" && value !== "hide") return { error: e.value };
    return { patch: { visible: value === "hide" ? false : undefined } };
  }
  if (field === "productType") {
    if (!value) return { error: e.value };
    if (value.length > 40) return { error: t.errors.tooLong(40) };
    return { patch: { productType: value } };
  }
  if (field === "categoryId") {
    const cat = categories.find((c) => c.id === value);
    if (!cat || !cat.sectionId) return { error: t.errors.category };
    return { patch: { categoryId: cat.id } };
  }
  if (field === "durability") return (DURABILITIES as string[]).includes(value) ? { patch: { filters: { durability: value as never } } } : { error: e.value };
  if (field === "moisture") return (MOISTURES as string[]).includes(value) ? { patch: { filters: { moisture: value as never } } } : { error: e.value };
  if (field === "underfloorHeating") return value === "yes" || value === "no" ? { patch: { filters: { underfloorHeating: value === "yes" } } } : { error: e.value };
  const rooms = ROOMS.filter((r) => values.includes(r));
  return rooms.length ? { patch: { filters: { rooms } } } : { error: e.value };
}

export interface BulkPlan {
  changes: BulkChange[];
  diffs: { name: string; slug: string; diff: FieldDiff[] }[];
  unchanged: number;
}

/** Какво точно ще се смени на всяка серия: показва се преди потвърждението и се прилага същото */
export function bulkPlan(rows: CatalogRow[], patch: Partial<SiteSeriesFields>, categories: Category[]): BulkPlan {
  const plan: BulkPlan = { changes: [], diffs: [], unchanged: 0 };
  for (const r of rows) {
    const before = r.record?.published ?? {};
    // категорията, която серията вече има в източника, не е промяна
    const own = patch.categoryId && patch.categoryId === r.series.categoryId ? { ...patch, categoryId: undefined } : patch;
    const diff = diffFields(before, mergeFields(before, own), r.series, categories);
    if (!diff.length) {
      plan.unchanged++;
      continue;
    }
    plan.changes.push({ key: r.record?.key ?? r.series.id, codes: r.series.variants.map((v) => v.code), patch: own });
    plan.diffs.push({ name: r.series.name, slug: r.series.slug, diff });
  }
  return plan;
}
