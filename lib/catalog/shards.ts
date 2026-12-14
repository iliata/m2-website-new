/**
 * Каталогът на парчета (`npm run shards` → `.shards/`). В Cloudflare Workers една заявка има 10 ms процесорно време
 * (безплатният план) и 128 MB памет, а `data/catalog.json` е 24 MB: затова никоя заявка не чете целия каталог, а
 * само парчето, което ѝ трябва.
 *
 *   categories.json              всички категории (малък файл)
 *   manifest.json                кое парче къде е: категориите със серии, броят парчета, разделите
 *   series/<n>.json              пълните серии по адрес (slug), 256 кофи → една заявка чете един малък файл
 *   variants/<n>.json            id на вариант → slug на серията
 *   codes/<n>.json               код на вариант → slug на серията и id на варианта
 *   list/<категория>.<n>.json    сериите на една категория (за списъците и филтрите), на части до ~256 KB
 *   tree/<категория>.<n>.json    сериите на категория с всичките ѝ подкатегории, когато иначе са много файлове
 *   section/<раздел>.<n>.json    всички серии на един раздел („none“ са сериите без раздел)
 *   promo.<n>.json               сериите с вариант в промоция
 *   search/<раздел>.json         редовете за търсенето (lib/catalog/search.ts)
 *
 * Чисти функции: без диск и без Next. Скриптът записва файловете, `shard-source.ts` ги чете.
 */
import type { SectionId } from "@/config/sections";
import { CategoryTree } from "./routes";
import { searchDoc } from "./search";
import type { Category, SearchDoc, Series } from "./types";

// 256 (преди 1 024): файловете с данните за преход (/_rsc) удвоиха броя на статичните файлове, а безплатният план
// позволява 20 000. Публичните страници вече не четат парчетата; чете ги само това, което остава при Worker-а.
export const SERIES_BUCKETS = 256;
export const KEY_BUCKETS = 64;
/** горна граница за едно парче от списък (знаци в JSON) */
export const LIST_CHUNK = 256 * 1024;
/**
 * Горна граница за парче от сборен списък (раздел или категория с подкатегориите ѝ). В Workers една заявка има
 * право на ограничен брой вътрешни четения (50 в безплатния план): „Интериорни врати“ е 91 малки файла по един на
 * модел, а разделът „Врати“ 133, и страницата падаше при отваряне от менюто. Сборните списъци са малко на брой.
 */
export const MERGED_CHUNK = 2 * 1024 * 1024;
/** категория с подкатегории получава сборен списък, когато иначе се четат повече файлове от това */
export const TREE_MIN_FILES = 4;

/** FNV-1a върху знаците на ключа: една и съща кофа при писане и при четене */
export function bucketOf(key: string, buckets: number): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0) % buckets;
}

export const shardFile = {
  categories: "categories.json",
  manifest: "manifest.json",
  series: (slug: string) => `series/${bucketOf(slug, SERIES_BUCKETS)}.json`,
  variants: (id: string) => `variants/${bucketOf(id, KEY_BUCKETS)}.json`,
  codes: (code: string) => `codes/${bucketOf(code, KEY_BUCKETS)}.json`,
  list: (categoryId: string, chunk: number) => `list/${categoryId}.${chunk}.json`,
  tree: (categoryId: string, chunk: number) => `tree/${categoryId}.${chunk}.json`,
  section: (section: string, chunk: number) => `section/${section}.${chunk}.json`,
  promo: (chunk: number) => `promo.${chunk}.json`,
  search: (section: string) => `search/${section}.json`,
};

/** Серията с мястото ѝ в каталога: списъците се събират от няколко парчета и се подреждат по него */
export type Placed = [order: number, series: Series];

export interface ShardManifest {
  /** общо серии */
  total: number;
  /** категориите със серии: брой парчета и разделите на сериите вътре */
  lists: Record<string, { chunks: number; sections: (SectionId | null)[] }>;
  /** категориите със сборен списък (самата категория + подкатегориите ѝ): брой парчета */
  trees?: Record<string, number>;
  /** сборният списък на всеки раздел: брой парчета; „none“ са сериите без раздел */
  sectionLists?: Record<string, number>;
  promoChunks: number;
  /** категориите от първо ниво със серии, по раздел */
  sectionRoots: Partial<Record<SectionId, string[]>>;
  /** разделите с редове за търсене; „none“ са сериите без раздел */
  searchSections: string[];
}

/** Имената на категорията и на тези над нея (за търсенето) */
export function categoryNamesOf(tree: CategoryTree): (s: Series) => string[] {
  return (s) => {
    const out: string[] = [];
    for (let c = tree.get(s.categoryId); c; c = c.parentId ? tree.get(c.parentId) : undefined) out.push(c.name);
    return out;
  };
}

export function searchDocsOf(series: Series[], categories: Category[]): SearchDoc[] {
  const names = categoryNamesOf(new CategoryTree(categories));
  return series.map((s, order) => searchDoc(s, names(s), order));
}

export function sectionRootsOf(series: Series[], categories: Category[], sectionId: SectionId): string[] {
  const tree = new CategoryTree(categories);
  const roots = new Set<string>();
  for (const s of series) {
    if (s.sectionId !== sectionId || s.unlisted) continue;
    const root = tree.root(s.categoryId)?.id;
    if (root) roots.add(root);
  }
  return [...roots];
}

export const hasPromo = (s: Series) => s.variants.some((v) => v.isPromo);

export function findByCodeIn(series: Series[], code: string) {
  for (const s of series) {
    const variant = s.variants.find((v) => v.code === code);
    if (variant) return { series: s, variant };
  }
  return null;
}

function chunked(items: Placed[], limit = LIST_CHUNK): Placed[][] {
  const chunks: Placed[][] = [];
  let current: Placed[] = [];
  let size = 0;
  for (const item of items) {
    const length = JSON.stringify(item).length;
    if (current.length && size + length > limit) {
      chunks.push(current);
      current = [];
      size = 0;
    }
    current.push(item);
    size += length;
  }
  if (current.length || !chunks.length) chunks.push(current);
  return chunks;
}

/** Всички файлове на каталога: име → JSON текст */
export function buildShards(categories: Category[], series: Series[]): Map<string, string> {
  const files = new Map<string, string>();
  const put = (name: string, value: unknown) => files.set(name, JSON.stringify(value));
  put(shardFile.categories, categories);

  const bySlug = new Map<string, Record<string, Series>>();
  const byVariant = new Map<string, Record<string, string>>();
  const byCode = new Map<string, Record<string, [slug: string, variantId: string]>>();
  const byCategory = new Map<string, Placed[]>();
  const promo: Placed[] = [];
  const into = <T>(map: Map<string, Record<string, T>>, file: string, key: string, value: T, keepFirst = false) => {
    let record = map.get(file);
    if (!record) map.set(file, (record = {}));
    if (!keepFirst || !(key in record)) record[key] = value;
  };
  series.forEach((s, order) => {
    // при еднакъв адрес печели първата серия, както при търсенето в целия списък
    into(bySlug, shardFile.series(s.slug), s.slug, s, true);
    for (const v of s.variants) {
      into(byVariant, shardFile.variants(v.id), v.id, s.slug, true);
      if (v.code) into(byCode, shardFile.codes(v.code), v.code, [s.slug, v.id], true);
    }
    const list = byCategory.get(s.categoryId);
    if (list) list.push([order, s]);
    else byCategory.set(s.categoryId, [[order, s]]);
    if (hasPromo(s)) promo.push([order, s]);
  });
  for (const map of [bySlug, byVariant, byCode]) for (const [file, record] of map) put(file, record);

  const manifest: ShardManifest = { total: series.length, lists: {}, promoChunks: 0, sectionRoots: {}, searchSections: [] };
  for (const [categoryId, items] of byCategory) {
    const chunks = chunked(items);
    chunks.forEach((chunk, n) => put(shardFile.list(categoryId, n), chunk));
    manifest.lists[categoryId] = { chunks: chunks.length, sections: [...new Set(items.map(([, s]) => s.sectionId))] };
  }
  // сборните списъци: по раздел (винаги) и по категория с подкатегориите ѝ (само където спестяват четения)
  const tree = new CategoryTree(categories);
  const bySectionList = new Map<string, Placed[]>();
  const bySubtree = new Map<string, { items: Placed[]; files: number; own: Set<string> }>();
  for (const [categoryId, items] of byCategory) {
    for (const item of items) {
      const key = item[1].sectionId ?? "none";
      const list = bySectionList.get(key);
      if (list) list.push(item);
      else bySectionList.set(key, [item]);
    }
    const seen = new Set<string>();
    for (let c = tree.get(categoryId); c && !seen.has(c.id); c = c.parentId ? tree.get(c.parentId) : undefined) {
      seen.add(c.id);
      let entry = bySubtree.get(c.id);
      if (!entry) bySubtree.set(c.id, (entry = { items: [], files: 0, own: new Set() }));
      entry.items.push(...items);
      entry.files += manifest.lists[categoryId].chunks;
      entry.own.add(categoryId);
    }
  }
  const inOrder = (items: Placed[]) => [...items].sort((a, b) => a[0] - b[0]);
  manifest.sectionLists = {};
  for (const [section, items] of bySectionList) {
    const chunks = chunked(inOrder(items), MERGED_CHUNK);
    chunks.forEach((chunk, n) => put(shardFile.section(section, n), chunk));
    manifest.sectionLists[section] = chunks.length;
  }
  manifest.trees = {};
  for (const [categoryId, entry] of bySubtree) {
    if (entry.own.size < 2 || entry.files <= TREE_MIN_FILES) continue;
    const chunks = chunked(inOrder(entry.items), MERGED_CHUNK);
    if (chunks.length >= entry.files) continue;
    chunks.forEach((chunk, n) => put(shardFile.tree(categoryId, n), chunk));
    manifest.trees[categoryId] = chunks.length;
  }

  const promoChunks = chunked(promo);
  promoChunks.forEach((chunk, n) => put(shardFile.promo(n), chunk));
  manifest.promoChunks = promoChunks.length;

  const docs = searchDocsOf(series, categories);
  const bySection = new Map<string, SearchDoc[]>();
  for (const doc of docs) {
    const key = doc.sectionId ?? "none";
    const list = bySection.get(key);
    if (list) list.push(doc);
    else bySection.set(key, [doc]);
  }
  for (const [section, list] of bySection) put(shardFile.search(section), list);
  manifest.searchSections = [...bySection.keys()];

  for (const id of new Set(series.map((s) => s.sectionId))) if (id) manifest.sectionRoots[id] = sectionRootsOf(series, categories, id);
  put(shardFile.manifest, manifest);
  return files;
}
