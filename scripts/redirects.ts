/**
 * 301 от стария сайт към новите адреси (решение 13, Фаза 3). Пуска се след `npm run catalog`:
 *
 *   npm run redirects
 *
 * Чете data/redirects.json (от изтеглянето) и сменя целите:
 *   /produkti/<продукт>             → /<раздел>/<категория>/<серия>?tsvyat=<вариант>
 *   /<раздел>/<категория>/<подкат.> → серията, ако подкатегорията е един модел (вратите); иначе /<раздел>/<категория>?vid=<подкат.>
 * Останалите (блог, страници) се оставят за Фаза 6. Може да се пуска многократно.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { sections } from "../config/sections";
import type { CategoryStructure } from "../lib/catalog/category-structure";
import { CategoryTree, anyCategoryHref, categoryHref, seriesHref } from "../lib/catalog/routes";
import type { Category, Product, Series } from "../lib/catalog/types";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = <T>(rel: string) => JSON.parse(readFileSync(path.join(ROOT, rel), "utf8")) as T;
const redirects = read<{ from: string; to: string }[]>("data/redirects.json");
const { series } = read<{ series: Series[] }>("data/catalog.json");
const tree = new CategoryTree(read<Category[]>("data/categories.json"));

const productBySlug = new Map(read<Product[]>("data/products.json").map((p) => [p.slug, p]));
const byVariantSlug = new Map(series.flatMap((s) => s.variants.map((v) => [v.slug, { s, v }] as const)));
const sectionHrefs = new Set(sections.map((s) => s.href));
const stats = { products: 0, productsMissing: 0, subToSeries: 0, subToFilter: 0, untouched: 0 };
const missing: string[] = [];

for (const r of redirects) {
  const product = r.to.match(/^\/produkti\/(.+)$/);
  if (product) {
    const hit = byVariantSlug.get(product[1]);
    if (hit) {
      r.to = seriesHref(hit.s, tree, hit.v);
      stats.products++;
    } else {
      // празни страници на стария сайт („КОНСУЛТАЦИЯ“, без снимка и цена) → категорията на продукта
      const p = productBySlug.get(product[1]);
      const root = p ? tree.root(p.categoryId) : undefined;
      r.to = root?.sectionId ? categoryHref(root) : "/";
      missing.push(`${r.from} → ${r.to}`);
      stats.productsMissing++;
    }
    continue;
  }
  const parts = r.to.split("/").filter(Boolean);
  // подкатегория (/steni/stenni-oblitsovki/paneli) или по-дълбока (…/paneli/darveni-3d-paneli)
  const sub = parts.length >= 3 && sectionHrefs.has(`/${parts[0]}`) ? tree.bySlugIn(parts[parts.length - 1]) : undefined;
  if (sub && sub.parentId && tree.root(sub.id)?.slug === parts[1]) {
    const inSub = series.filter((s) => s.categoryId === sub.id);
    if (inSub.length === 1) {
      r.to = seriesHref(inSub[0], tree);
      stats.subToSeries++;
    } else {
      r.to = `/${parts[0]}/${parts[1]}?vid=${sub.slug}`;
      stats.subToFilter++;
    }
    continue;
  }
  stats.untouched++;
}

/*
 * Новата подредба на категориите (data/category-structure.json, решения 64–70): целите, които вече сочат към
 * новия сайт, се насочват наново, за да остане едно пренасочване:
 *   /<раздел>/<категория>?vid=<подкат.> → страницата на подкатегорията или новата ѝ категория от първо ниво
 *   /<раздел>/<категория>/<серия>?tsvyat=… → новият адрес на серията (и на слетите серии)
 */
const structure = read<CategoryStructure>("data/category-structure.json");
const seriesBySlug = new Map(series.map((s) => [s.slug, s]));
for (const [from, into] of Object.entries(structure.mergeSeries)) if (seriesBySlug.has(into)) seriesBySlug.set(from, seriesBySlug.get(into)!);
const filled = new Set<string>();
for (const s of series) for (let c = tree.get(s.categoryId); c; c = c.parentId ? tree.get(c.parentId) : undefined) filled.add(c.id);
const retarget = { categories: 0, series: 0, missing: [] as string[] };
const categoryTarget = (id: string): string | undefined => {
  const c = tree.get(id);
  if (!c) return undefined;
  if (filled.has(c.id)) return anyCategoryHref(c, tree);
  if (structure.moveCategory[c.id]) return categoryTarget(structure.moveCategory[c.id]);
  return structure.emptyCategoryTarget[c.id];
};
/** старите адреси на категория без продукти (/bg/335/…) следват emptyCategoryTarget и когато целта ѝ се смени */
const oldCategory = (from: string) => /^\/bg\/(?:manufacturer\/)?(\d+)\//.exec(from)?.[1];
for (const r of redirects) {
  const old = oldCategory(r.from);
  const emptyTarget = old && structure.emptyCategoryTarget[`cat-${old}`] ? categoryTarget(`cat-${old}`) : undefined;
  if (emptyTarget) {
    if (emptyTarget !== r.to) retarget.categories++;
    r.to = emptyTarget;
    continue;
  }
  const url = new URL(r.to, "https://m2.local");
  const parts = url.pathname.split("/").filter(Boolean);
  if (!sectionHrefs.has(`/${parts[0]}`) || parts.length < 2) continue;
  let to: string | undefined;
  if (parts.length === 2) {
    const vid = url.searchParams.get("vid");
    const c = tree.bySlugIn(vid ?? parts[1]);
    to = c ? categoryTarget(c.id) : undefined;
    if (to && to !== r.to) retarget.categories++;
  } else if (parts.length === 3) {
    const s = seriesBySlug.get(parts[2]);
    const tsvyat = url.searchParams.get("tsvyat");
    to = s ? seriesHref(s, tree, s.variants.find((v) => v.slug === tsvyat)) : undefined;
    if (to && to !== r.to) retarget.series++;
  }
  if (to) r.to = to;
  else retarget.missing.push(`${r.from} → ${r.to}`);
}
console.log("Нова подредба:", { categories: retarget.categories, series: retarget.series, missing: retarget.missing.length });
if (retarget.missing.length) console.log(retarget.missing.slice(0, 10).join("\n"));

writeFileSync(path.join(ROOT, "data/redirects.json"), JSON.stringify(redirects, null, 2) + "\n");
console.log(stats);
if (missing.length) console.log("Празни страници → категорията:", missing.slice(0, 10).join("\n"), missing.length > 10 ? `… (${missing.length})` : "");
