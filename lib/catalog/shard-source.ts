/**
 * CatalogSource върху парчетата на каталога (lib/catalog/shards.ts). Всяко четене зарежда само нужните файлове;
 * разчетените се пазят в паметта на процеса до общ размер `CACHE_LIMIT` (най-старите отпадат).
 *
 * Пази се готовата стойност, не обещанието за нея: в Workers чакащо четене принадлежи на заявката, която го е
 * започнала, и друга заявка в същия екземпляр не може да го чака. Две едновременни заявки четат файла по веднъж.
 *
 * Без „server-only“ и без Next: четецът идва отвън (lib/storage/data-files.ts), за да се тества и да върви в proxy.ts.
 */
import type { SectionId } from "@/config/sections";
import type { DataReader } from "@/lib/storage/data-files";
import { shardFile, type Placed, type ShardManifest } from "./shards";
import type { CatalogSource, Category, SearchDoc, Series, SeriesFilter } from "./types";

/** знаци JSON, пазени разчетени в паметта (един изолат в Workers има 128 MB) */
const CACHE_LIMIT = 24 * 1024 * 1024;

export function createShardSource(read: DataReader): CatalogSource {
  const cache = new Map<string, { size: number; value: unknown }>();
  let held = 0;

  async function load<T>(name: string): Promise<T | null> {
    const hit = cache.get(name);
    if (hit) {
      // последно ползваният отива накрая
      cache.delete(name);
      cache.set(name, hit);
      return hit.value as T;
    }
    const text = await read(name);
    if (text === null) return null;
    const value = JSON.parse(text) as T;
    // друга заявка може да е прочела същия файл междувременно
    const other = cache.get(name);
    if (other) return other.value as T;
    cache.set(name, { size: text.length, value });
    held += text.length;
    for (const [key, old] of cache) {
      if (held <= CACHE_LIMIT) break;
      if (key === name) continue;
      cache.delete(key);
      held -= old.size;
    }
    return value;
  }

  async function need<T>(name: string): Promise<T> {
    const value = await load<T>(name);
    if (value === null) throw new Error(`Catalog shard is missing: ${name}`);
    return value;
  }

  const manifest = () => need<ShardManifest>(shardFile.manifest);
  /** редовете за търсене от всички раздели, вече в реда на каталога */
  let allDocs: SearchDoc[] | null = null;
  const categories = () => need<Category[]>(shardFile.categories);

  /** id на категорията + всички нейни подкатегории */
  function withChildren(all: Category[], id: string): Set<string> {
    const ids = new Set([id]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const c of all) {
        if (c.parentId && ids.has(c.parentId) && !ids.has(c.id)) {
          ids.add(c.id);
          grew = true;
        }
      }
    }
    return ids;
  }

  const ordered = (chunks: Placed[][]) => chunks.flat().sort((a, b) => a[0] - b[0]).map(([, series]) => series);

  async function getSeries(slug: string): Promise<Series | null> {
    const record = await load<Record<string, Series>>(shardFile.series(slug));
    return (record && Object.hasOwn(record, slug) ? record[slug] : null) ?? null;
  }

  return {
    categories,
    async listSeries(filter: SeriesFilter = {}) {
      const { lists, promoChunks, trees, sectionLists } = await manifest();
      const cats = filter.categoryId ? (filter.withSubcategories ? withChildren(await categories(), filter.categoryId) : new Set([filter.categoryId])) : null;
      const match = (s: Series) => (!filter.sectionId || s.sectionId === filter.sectionId) && (!cats || cats.has(s.categoryId)) && (!filter.promo || s.variants.some((v) => v.isPromo));
      const read = async (names: string[]) => ordered(await Promise.all(names.map((name) => need<Placed[]>(name)))).filter(match);
      const numbered = (count: number, name: (n: number) => string) => Array.from({ length: count }, (_, n) => name(n));
      // промоциите са отделно, малко парче: страниците с оферти не четат списъците на категориите
      if (filter.promo) return read(numbered(promoChunks, shardFile.promo));
      // сборните списъци (lib/catalog/shards.ts): малко файлове вместо по един на категория, заради тавана на
      // вътрешните четения за една заявка в Workers
      if (filter.categoryId && filter.withSubcategories && trees?.[filter.categoryId]) return read(numbered(trees[filter.categoryId], (n) => shardFile.tree(filter.categoryId!, n)));
      if (!cats && sectionLists) {
        const sections = filter.sectionId ? [filter.sectionId] : Object.keys(sectionLists);
        return read(sections.flatMap((section) => numbered(sectionLists[section] ?? 0, (n) => shardFile.section(section, n))));
      }
      const names: string[] = [];
      for (const [categoryId, list] of Object.entries(lists)) {
        if (cats && !cats.has(categoryId)) continue;
        if (filter.sectionId && !list.sections.includes(filter.sectionId)) continue;
        for (let n = 0; n < list.chunks; n++) names.push(shardFile.list(categoryId, n));
      }
      return read(names);
    },
    getSeries,
    async getVariant(id) {
      const record = await load<Record<string, string>>(shardFile.variants(id));
      const slug = record && Object.hasOwn(record, id) ? record[id] : undefined;
      const series = slug ? await getSeries(slug) : null;
      const variant = series?.variants.find((v) => v.id === id);
      return series && variant ? { series, variant } : null;
    },
    async findByCode(code) {
      const record = await load<Record<string, [string, string]>>(shardFile.codes(code));
      const found = record && Object.hasOwn(record, code) ? record[code] : undefined;
      const series = found ? await getSeries(found[0]) : null;
      const variant = series?.variants.find((v) => v.id === found![1]);
      return series && variant ? { series, variant } : null;
    },
    async sectionRoots(sectionId: SectionId) {
      return (await manifest()).sectionRoots[sectionId] ?? [];
    },
    async searchDocs(sectionId?: SectionId) {
      if (sectionId) return (await load<SearchDoc[]>(shardFile.search(sectionId))) ?? [];
      if (allDocs) return allDocs;
      const lists = await Promise.all((await manifest()).searchSections.map((section) => load<SearchDoc[]>(shardFile.search(section))));
      return (allDocs = lists.flatMap((list) => list ?? []).sort((a, b) => a.order - b.order));
    },
  };
}
