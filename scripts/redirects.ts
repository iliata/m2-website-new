/**
 * 301 от стария сайт към новите адреси (решение 13, Фаза 3). Пуска се след `npm run catalog`:
 *
 *   npm run redirects
 *
 * Чете data/redirects.json (от изтеглянето) и сменя целите на старите адреси на категории и продукти по стария
 * им номер (виж по-долу). Останалите (блог, страници) не се пипат. Може да се пуска многократно.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { CategoryStructure } from "../lib/catalog/category-structure";
import { collectionsWithPages } from "../lib/catalog/collection-paths";
import { brandSlug } from "../lib/catalog/query";
import { CategoryTree, anyCategoryHref, categoryHref, seriesHref, subcategoryHref } from "../lib/catalog/routes";
import type { Category, Product, Series } from "../lib/catalog/types";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = <T>(rel: string) => JSON.parse(readFileSync(path.join(ROOT, rel), "utf8")) as T;
const redirects = read<{ from: string; to: string }[]>("data/redirects.json");
const { series } = read<{ series: Series[] }>("data/catalog.json");
const tree = new CategoryTree(read<Category[]>("data/categories.json"));

/*
 * Категориите на стария сайт (data/category-structure.json, решение № 88): всеки стар адрес на категория или продукт
 * се сочи наново по стария си номер, за да остане едно пренасочване и при промяна на каталога:
 *   /bg/<N>/… и /bg/manufacturer/<N>/… → категорията cat-N: своята страница, филтърът ?vid= в категорията от първо
 *     ниво, единствената серия в подкатегорията на модел или (празна на стария сайт) най-близкият родител;
 *   /bg/item/<N>/… → серията и цветът на продукта item-N.
 * Промоции и Разпродажба (без раздел) водят към своите страници с оферти и не се пипат.
 */
const structure = read<CategoryStructure>("data/category-structure.json");
const listed = series.filter((s) => !s.unlisted);
const filled = new Set<string>();
for (const s of listed) for (let c = tree.get(s.categoryId); c; c = c.parentId ? tree.get(c.parentId) : undefined) filled.add(c.id);
const emptyOld = new Map(structure.emptyOldCategories.items.map((c) => [c.id, c]));
const byVariantId = new Map(series.flatMap((s) => s.variants.map((v) => [v.id, { s, v }] as const)));
const productById = new Map(read<Product[]>("data/products.json").map((p) => [p.id, p]));
const doorReplaced = new Map((existsSync(path.join(ROOT, "data/review/door-catalog-replaced.json")) ? read<{ items: { id: string; line: string | null; to: string | null }[] }>("data/review/door-catalog-replaced.json").items : []).map((x) => [x.id, x]));
const doorsRootId = [...new Set(series.filter((s) => s.sectionId === "doors" && s.productType === "Интериорна врата").map((s) => tree.root(s.categoryId)?.id))].find(Boolean) ?? "";
const retarget = { categories: 0, items: 0, missing: [] as string[] };
const categoryTarget = (id: string): string | undefined => {
  const c = tree.get(id);
  if (!c) {
    const empty = emptyOld.get(id);
    return empty ? categoryTarget(empty.parentId) : undefined;
  }
  if (!c.sectionId) return undefined;
  if (!filled.has(c.id)) return c.parentId ? categoryTarget(c.parentId) : categoryHref(c);
  // подкатегория на модел без своя страница (врата, дръжка): старият адрес води направо към единствената серия
  if (c.parentId && !subcategoryHref(c, tree) && !tree.children(c.id).length) {
    const inside = listed.filter((s) => s.categoryId === c.id);
    if (inside.length === 1) return seriesHref(inside[0], tree);
  }
  return anyCategoryHref(c, tree);
};
/*
 * Архивираните продукти (data/archived.json; вече ги няма на стария сайт): старият им адрес и адресът им на новия сайт
 * водят към колекцията им, ако тя още има страница, иначе към категорията им. Никога към началната страница.
 */
interface Archived { id: string; categoryId: string; seriesSlug?: string; collection?: { brand: string; name: string } }
const archived = new Map((existsSync(path.join(ROOT, "data/archived.json")) ? read<Archived[]>("data/archived.json") : []).map((entry) => [entry.id, entry]));
const collectionPages = collectionsWithPages(tree, series).collections;
const archivedTarget = (entry: Archived): string | undefined =>
  (entry.collection && collectionPages.find(({ collection }) => collection.brand === entry.collection!.brand && collection.name === entry.collection!.name && collection.categoryId === entry.categoryId)?.href)
  ?? categoryTarget(entry.categoryId);
/** стар номер на продукт Barański → новият му адрес: за /bg/item/<номер>/… с друго име и за /p/e/<номер> (proxy.ts) */
const doorLinks: Record<string, string> = {};
for (const r of redirects) {
  const item = /^\/bg\/item\/(\d+)\//.exec(r.from)?.[1];
  const cat = /^\/bg\/(?:manufacturer\/)?(\d+)\//.exec(r.from)?.[1];
  let to: string | undefined;
  if (item) {
    const hit = byVariantId.get(`item-${item}`);
    const replaced = doorReplaced.get(`item-${item}`);
    if (hit) to = seriesHref(hit.s, tree, hit.v);
    else if (replaced) {
      // продукт Barański от стария сайт (решение № 125): колекцията → новата ѝ страница; каса или плъзгаща система
      // (вече само в конфигуратора) → вратите Barański от същата линия, никога началната страница
      const s = replaced.to ? listed.find((x) => x.slug === replaced.to) : undefined;
      const doors = tree.get(doorsRootId);
      to = s ? seriesHref(s, tree) : doors ? `${categoryHref(doors)}${replaced.line ? `?marka=${brandSlug(`Baranski ${replaced.line}`)}` : ""}` : undefined;
      if (to) doorLinks[item] = to;
    } else {
      // празните страници на стария сайт („КОНСУЛТАЦИЯ“) → категорията на продукта
      const p = productById.get(`item-${item}`);
      const gone = archived.get(`item-${item}`);
      to = (gone && archivedTarget(gone)) ?? (p ? categoryTarget(p.categoryId) : undefined);
    }
    if (to && to !== r.to) retarget.items++;
  } else if (cat && (tree.get(`cat-${cat}`) || emptyOld.has(`cat-${cat}`))) {
    const c = tree.get(`cat-${cat}`);
    if (c && !c.sectionId) continue;
    to = categoryTarget(`cat-${cat}`);
    if (to && to !== r.to) retarget.categories++;
  } else continue;
  if (to) r.to = to;
  else retarget.missing.push(`${r.from} → ${r.to}`);
}
// категориите от менюто на стария сайт без продукти и без изтеглена страница (/bg/48/masiven-parket.htm)
const known = new Set(redirects.map((r) => r.from));
for (const c of structure.emptyOldCategories.items) {
  const to = categoryTarget(c.id);
  if (!to) continue;
  const paged = c.path.replace(/^(\/bg\/\d+)\//, "$1/:page(\\d+)/");
  for (const from of [c.path, paged, c.path.replace(/^\/bg\//, "/bg/manufacturer/")]) {
    const hit = redirects.find((r) => r.from === from);
    if (hit) hit.to = to;
    else if (!known.has(from)) redirects.push({ from, to });
  }
}
// адресът на архивирания продукт на новия сайт (вече е бил в картата на сайта) → същата цел
for (const entry of archived.values()) {
  const category = tree.get(entry.categoryId);
  const to = archivedTarget(entry);
  if (!entry.seriesSlug || !category || !to) continue;
  const from = `${anyCategoryHref(category, tree)}/${entry.seriesSlug}`;
  const hit = redirects.find((r) => r.from === from);
  if (hit) hit.to = to;
  else redirects.push({ from, to });
}
console.log("Категориите на стария сайт:", { categories: retarget.categories, items: retarget.items, missing: retarget.missing.length });
if (retarget.missing.length) console.log(retarget.missing.slice(0, 10).join("\n"));

writeFileSync(path.join(ROOT, "data/redirects.json"), JSON.stringify(redirects, null, 2) + "\n");
writeFileSync(path.join(ROOT, "data/door-replaced-links.json"), JSON.stringify(Object.fromEntries(Object.entries(doorLinks).sort(([a], [b]) => Number(a) - Number(b))), null, 2) + "\n");
