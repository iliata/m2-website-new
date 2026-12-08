/**
 * Публичният каталог = данните от източника + публикуваните полета на сайта (lib/catalog/site-fields.ts).
 * Само за сървъра. Публикуваното се чете от отделен файл (по подразбиране `.admin-local/site-published.json`,
 * извън git), който панелът пише при „Публикувай“, при промоция и при спиране на пробването. Черновите не са в него.
 * Няма файл → каталогът е точно както идва от източника. С истинската база това става образът от ADMIN_PLAN §3.4.
 *
 * Промоциите се включват и изключват сами: наслагването се смята за днешната дата в София и се пази до смяна на
 * файла, на каталога или на датата.
 */
import "server-only";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { applySiteData, emptySiteData, sofiaToday, type PublishedSiteData } from "./site-fields";
import { findByCodeIn, hasPromo, searchDocsOf, sectionRootsOf } from "./shards";
import type { CatalogSource, Category, SearchDoc, Series, SeriesFilter } from "./types";

export const siteDataFile = () => process.env.SITE_DATA_FILE || path.join(process.cwd(), ".admin-local", "site-published.json");

interface FileState {
  mtime: number;
  data: PublishedSiteData;
  checkedAt: number;
}

/** id на категорията + всички нейни подкатегории */
export function categoryWithChildren(categories: Category[], id: string): Set<string> {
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

export function createSiteSource(base: CatalogSource, file: () => string = siteDataFile, clock: () => Date = () => new Date()): CatalogSource & { siteData(): Promise<PublishedSiteData>; refresh(): void } {
  let state: FileState | null = null;
  let view: { mtime: number; today: string; first: Series | undefined; count: number; series: Series[] } | null = null;

  async function siteFile(): Promise<FileState> {
    // в продукционна версия файлът се проверява най-много веднъж на 2 s; при разработка всеки път
    const now = Date.now();
    if (state && process.env.NODE_ENV === "production" && now - state.checkedAt < 2000) return state;
    const mtime = await stat(/*turbopackIgnore: true*/ file()).then((s) => s.mtimeMs, () => 0);
    if (state && state.mtime === mtime) {
      state.checkedAt = now;
      return state;
    }
    let data = emptySiteData();
    if (mtime) {
      try {
        data = { ...emptySiteData(), ...(JSON.parse(await readFile(/*turbopackIgnore: true*/ file(), "utf8")) as PublishedSiteData) };
      } catch {
        // счупен или наполовина записан файл: оставаме с последните добри данни
        if (state) return state;
      }
    }
    state = { mtime, data, checkedAt: now };
    return state;
  }

  /** редовете за търсене на последния образ с публикуваното */
  let docs: { series: Series[]; docs: SearchDoc[] } | null = null;

  /** Няма публикувано от панела: каталогът е точно източникът и всяко четене отива направо в него (на парчета) */
  const plain = async () => !(await siteFile()).mtime;

  async function all(): Promise<Series[]> {
    const [raw, site] = await Promise.all([base.listSeries(), siteFile()]);
    if (!site.mtime) return raw;
    const today = sofiaToday(clock());
    if (view && view.mtime === site.mtime && view.today === today && view.first === raw[0] && view.count === raw.length) return view.series;
    const series = applySiteData(raw, await base.categories(), site.data, today);
    view = { mtime: site.mtime, today, first: raw[0], count: raw.length, series };
    return series;
  }

  return {
    categories: () => base.categories(),
    async siteData() {
      return (await siteFile()).data;
    },
    /** следващото четене гледа файла веднага (след промяна от панела), без да чака 2-те секунди */
    refresh() {
      if (state) state.checkedAt = 0;
    },
    async listSeries(filter: SeriesFilter = {}) {
      if (await plain()) return base.listSeries(filter);
      const series = await all();
      if (!filter.sectionId && !filter.categoryId && !filter.promo) return series;
      const cats = filter.categoryId
        ? filter.withSubcategories
          ? categoryWithChildren(await base.categories(), filter.categoryId)
          : new Set([filter.categoryId])
        : null;
      return series.filter((s) => (!filter.sectionId || s.sectionId === filter.sectionId) && (!cats || cats.has(s.categoryId)) && (!filter.promo || hasPromo(s)));
    },
    async getSeries(slug) {
      if (await plain()) return base.getSeries(slug);
      return (await all()).find((s) => s.slug === slug) ?? null;
    },
    async getVariant(id) {
      if (await plain()) return base.getVariant(id);
      for (const series of await all()) {
        const variant = series.variants.find((v) => v.id === id);
        if (variant) return { series, variant };
      }
      return null;
    },
    async findByCode(code) {
      if (await plain()) return base.findByCode(code);
      return findByCodeIn(await all(), code);
    },
    async sectionRoots(sectionId) {
      if (await plain()) return base.sectionRoots(sectionId);
      return sectionRootsOf(await all(), await base.categories(), sectionId);
    },
    async searchDocs(sectionId) {
      if (await plain()) return base.searchDocs(sectionId);
      const series = await all();
      if (docs?.series !== series) docs = { series, docs: searchDocsOf(series, await base.categories()) };
      return sectionId ? docs.docs.filter((doc) => doc.sectionId === sectionId) : docs.docs;
    },
  };
}
