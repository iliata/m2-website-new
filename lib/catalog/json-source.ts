/**
 * CatalogSource от data/catalog.json (сглобява се с `npm run catalog`). Само за сървъра.
 * По-късно се заменя от Gensoft (INTEGRATIONS.md) без промяна в компонентите.
 */
import "server-only";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import type { CatalogSource, Category, Series, SeriesFilter } from "./types";

interface CatalogFile {
  builtAt: string;
  series: Series[];
}

let cache: Promise<{ series: Series[]; categories: Category[] }> | null = null;
let cachedMtime = 0;

async function load() {
  // при разработка: след `npm run catalog` новият файл се чете без рестарт на сървъра
  if (process.env.NODE_ENV === "development") {
    const m = (await stat(path.join(process.cwd(), "data/catalog.json")).catch(() => null))?.mtimeMs ?? 0;
    if (m !== cachedMtime) {
      cachedMtime = m;
      cache = null;
    }
  }
  cache ??= (async () => {
    const root = process.cwd();
    const [cat, cats] = await Promise.all([
      readFile(path.join(root, "data/catalog.json"), "utf8").then((t) => JSON.parse(t) as CatalogFile),
      readFile(path.join(root, "data/categories.json"), "utf8").then((t) => JSON.parse(t) as Category[]),
    ]);
    return { series: cat.series, categories: cats };
  })();
  return cache;
}

/** id на категорията + всички нейни подкатегории */
function withChildren(categories: Category[], id: string): Set<string> {
  const ids = new Set([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const c of categories) {
      if (c.parentId && ids.has(c.parentId) && !ids.has(c.id)) {
        ids.add(c.id);
        grew = true;
      }
    }
  }
  return ids;
}

export const jsonCatalog: CatalogSource = {
  async categories() {
    return (await load()).categories;
  },
  async listSeries(filter: SeriesFilter = {}) {
    const { series, categories } = await load();
    const cats = filter.categoryId ? (filter.withSubcategories ? withChildren(categories, filter.categoryId) : new Set([filter.categoryId])) : null;
    return series.filter((s) => (!filter.sectionId || s.sectionId === filter.sectionId) && (!cats || cats.has(s.categoryId)));
  },
  async getSeries(slug) {
    return (await load()).series.find((s) => s.slug === slug) ?? null;
  },
  async getVariant(id) {
    for (const series of (await load()).series) {
      const variant = series.variants.find((v) => v.id === id);
      if (variant) return { series, variant };
    }
    return null;
  },
};
