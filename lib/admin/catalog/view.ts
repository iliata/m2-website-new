/**
 * Зареждането на каталога за панела. Само за сървъра. Данните на продуктите се четат от източника
 * (`sourceCatalog`, само за четене), полетата на сайта от хранилището; тук двете се срещат.
 */
import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { sourceCatalog } from "@/lib/catalog";
import { productLayout } from "@/lib/catalog/presentation";
import { CategoryTree } from "@/lib/catalog/routes";
import { applySiteData, restrictedBrandOf, sofiaToday } from "@/lib/catalog/site-fields";
import type { Category, Series } from "@/lib/catalog/types";
import type { AdminStore } from "../store/types";
import { buildRow, bulkPatch, filterRows, readListParams, recordIndex, type CatalogRow, type RawParams } from "./rows";
import type { BrandRestriction, TryStop } from "./types";

export interface CatalogView {
  rows: CatalogRow[];
  categories: Category[];
  tree: CategoryTree;
  brands: string[];
}

export async function loadCatalog(store: AdminStore): Promise<CatalogView> {
  const [all, categories, records] = await Promise.all([sourceCatalog.listSeries(), sourceCatalog.categories(), store.catalog.records()]);
  const tree = new CategoryTree(categories);
  const chains = new Map<string, string[]>();
  const parents = (id: string) => {
    let chain = chains.get(id);
    if (!chain) {
      chain = [];
      let c = tree.get(id);
      while (c) {
        chain.push(c.id);
        c = c.parentId ? tree.get(c.parentId) : undefined;
      }
      chains.set(id, chain);
    }
    return chain;
  };
  const recordOf = recordIndex(records);
  const rows = all.map((s) => buildRow(s, recordOf(s), categories, parents, productLayout(s, tree)));
  const brands = [...new Set(all.map((s) => s.brand).filter((b): b is string => !!b))].sort((a, b) => a.localeCompare(b, "bg"));
  return { rows, categories, tree, brands };
}

/** Една серия от източника по адрес (slug), с категориите */
export async function loadSeries(slug: string): Promise<{ series: Series; categories: Category[]; tree: CategoryTree } | null> {
  const [series, categories] = await Promise.all([sourceCatalog.getSeries(slug), sourceCatalog.categories()]);
  return series ? { series, categories, tree: new CategoryTree(categories) } : null;
}

/** Избраните серии и промяната от адреса или формата: една и съща сметка за прегледа и за прилагането */
export async function bulkFromParams(store: AdminStore, raw: RawParams) {
  const view = await loadCatalog(store);
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const many = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []);
  const params = readListParams(raw);
  const scope = one(raw.obhvat) === "all" ? "all" : "picked";
  const picked = new Set(many(raw.red));
  const rows = scope === "all" ? filterRows(view.rows, params) : view.rows.filter((r) => picked.has(r.series.id));
  const field = one(raw.pole);
  const made = bulkPatch(field, many(raw.stoynost), view.categories);
  return { view, params, scope, rows, field, made };
}

/**
 * Серията, както ще изглежда на сайта след публикуване на черновата: публикуваното с черновата на мястото на
 * записа ѝ, заедно с активните промоции. null = серията ще е скрита.
 */
export async function draftSeries(store: AdminStore, series: Series, categories: Category[]): Promise<{ series: Series | null; hasDraft: boolean }> {
  const [data, record] = await Promise.all([store.catalog.published(), store.catalog.recordFor(series.id, series.variants.map((v) => v.code))]);
  if (record) data.series[record.key] = { codes: record.codes, fields: record.draft ?? record.published };
  return { series: applySiteData([series], categories, data, sofiaToday())[0] ?? null, hasDraft: !!record?.draft };
}

/* ───────────────────────── Продукти за пробване ───────────────────────── */


export type TrySurface = "floor" | "wall" | "door" | "fixture";
export type TryState = "allowed" | "stopped" | "check";

export interface TryRow {
  series: Series;
  variantId: string;
  code: string;
  name: string;
  surface: TrySurface;
  /** снимката, с която продуктът се пробва (или първата му снимка, ако не е допуснат) */
  image: string | null;
  autoOk: boolean;
  /** защо автоматичната проверка или прегледът на око го спира */
  reason: string | null;
  /** спрян от панела */
  stop: TryStop | null;
  /** ограничена марка: има предимство пред всичко друго */
  brand: BrandRestriction | null;
  /** спрян при прегледа на снимките (решение във файловете на сайта), не от панела */
  reviewed: boolean;
  state: TryState;
}

const json = async <T,>(file: string, fallback: T): Promise<T> => {
  try {
    return JSON.parse(await readFile(path.join(/*turbopackIgnore: true*/ process.cwd(), file), "utf8")) as T;
  } catch {
    return fallback;
  }
};

interface ReportItem {
  id: string;
  type?: string;
  ok: boolean;
  reason?: string;
}

const surfaceOf = (type: string | undefined): TrySurface => (type === "door" ? "door" : type === "fixture" ? "fixture" : type ? "wall" : "floor");

/**
 * Всеки вариант, който автоматичната проверка е гледала (scripts/visualizer/*), с резултата, причината и решението.
 * „Допуснат“ е точно това, което публичният визуализатор показва: готов файл, без спиране и без ограничена марка.
 */
export async function loadTryRows(store: AdminStore): Promise<TryRow[]> {
  const [all, floors, materials, floorReport, wallReport, floorReview, wallReview, stops, brands] = await Promise.all([
    sourceCatalog.listSeries(),
    json<Record<string, unknown>>("data/visualizer/floors.json", {}),
    json<Record<string, { src?: string; type?: string }>>("data/visualizer/materials.json", {}),
    json<ReportItem[]>("data/visualizer/floors-report.json", []),
    json<{ items?: ReportItem[] }>("data/review/visualizer-tryable-report.json", {}),
    json<Record<string, string>>("data/review/visualizer-floors.json", {}),
    json<{ items?: Record<string, string> }>("data/review/visualizer-tryable-reject.json", {}),
    store.catalog.tryStops(),
    store.catalog.brandRestrictions(),
  ]);
  const byId = new Map<string, { series: Series; code: string; name: string; image: string | null }>();
  for (const series of all) for (const v of series.variants) byId.set(v.id, { series, code: v.code, name: v.name, image: v.images[0] ?? null });
  const stopOf = new Map(stops.map((s) => [s.code, s]));
  const restricted = Object.fromEntries(brands.map((b) => [b.brand, b.reason]));
  const rows: TryRow[] = [];
  const seen = new Set<string>();
  const add = (item: ReportItem, surface: TrySurface, ready: boolean, image: string | null, review: string | undefined) => {
    const found = byId.get(item.id);
    if (!found || seen.has(item.id)) return;
    seen.add(item.id);
    const stop = stopOf.get(found.code) ?? null;
    const brandName = restrictedBrandOf(found.series, restricted);
    const brand = brandName ? brands.find((b) => b.brand === brandName) ?? null : null;
    const state: TryState = brand || stop || review ? "stopped" : ready ? "allowed" : "check";
    rows.push({
      series: found.series,
      variantId: item.id,
      code: found.code,
      name: found.name,
      surface,
      image: image ?? found.image,
      autoOk: item.ok,
      reason: review ?? item.reason ?? null,
      stop,
      brand,
      reviewed: !!review,
      state,
    });
  };
  for (const item of floorReport) add(item, "floor", !!floors[item.id], found(byId, item.id), typeof floorReview[item.id] === "string" && item.id !== "_" ? floorReview[item.id] : undefined);
  for (const item of wallReport.items ?? []) add(item, surfaceOf(item.type), !!materials[item.id], materials[item.id]?.src ?? null, wallReview.items?.[item.id]);
  return rows;
}

function found(byId: Map<string, { image: string | null }>, id: string) {
  return byId.get(id)?.image ?? null;
}
