/**
 * „Подобни продукти“ и „Още от колекцията“ на страницата на продукта. Чисти функции.
 *
 * Подборът зависи от целия раздел, затова за готовия сайт се смята предварително (`npm run shards` →
 * `related/<n>.json`): страницата чете само адресите на подбраните серии и зарежда тях (related-source.ts).
 */
import { accessoryCategories } from "@/content/catalog";
import { productLayout } from "./presentation";
import { toneOf } from "./query";
import type { CategoryTree } from "./routes";
import { bucketOf } from "./shards";
import type { Series, Variant } from "./types";

export interface Related {
  /** подобните: същата категория; първо същият тон, после най-близката цена */
  like: Series[];
  /** вратите от същата колекция */
  fromCollection: Series[];
  /** аксесоарите към облицовката от същата марка (ъгли, профили, лепила — решение 68) */
  accessories: Series[];
}

/** Подобните: същата категория; първо същият тон, после най-близката цена */
export function similarOf(s: Series, tone: ReturnType<typeof toneOf>, pool: Series[], tree: CategoryTree): Series[] {
  const root = tree.root(s.categoryId)?.id;
  const price = s.priceFrom?.amount;
  return pool
    .filter((x) => x.id !== s.id && !x.unlisted && tree.root(x.categoryId)?.id === root && x.variants.some((y) => y.images.length))
    .map((x) => ({
      x,
      score:
        (tone && x.variants.some((y) => toneOf(y) === tone) ? 0 : 1) * 1000 +
        (price && x.priceFrom ? Math.min(999, Math.abs(x.priceFrom.amount - price)) : 999),
    }))
    .sort((a, b) => a.score - b.score)
    .slice(0, 4)
    .map((e) => e.x);
}

export function collectionMatesOf(s: Series, pool: Series[], tree: CategoryTree): Series[] {
  return productLayout(s, tree) === "doors" && s.collection ? pool.filter((x) => x.id !== s.id && !x.unlisted && x.collection === s.collection).slice(0, 8) : [];
}

/** Аксесоарите към стенен панел: аксесоарите към облицовките (решение № 88) от същата марка */
export function accessoriesOf(s: Series, pool: Series[], tree: CategoryTree): Series[] {
  const isAccessory = (x: Series) => x.unlisted === "accessory" || accessoryCategories.includes(tree.root(x.categoryId)?.slug ?? "");
  if (s.sectionId !== "walls" || !s.brand || isAccessory(s)) return [];
  return pool.filter((x) => x.id !== s.id && x.brand === s.brand && isAccessory(x)).slice(0, 8);
}

/** `pool` са сериите на раздела */
export function relatedIn(s: Series, v: Variant, pool: Series[], tree: CategoryTree): Related {
  return { like: similarOf(s, toneOf(v), pool, tree), fromCollection: collectionMatesOf(s, pool, tree), accessories: accessoriesOf(s, pool, tree) };
}

/** Записът за една серия: адресите (slug) на подбраните; подобните са по тон на варианта („“ = без сигурен тон) */
export interface RelatedRecord {
  mates: string[];
  /** аксесоарите към облицовката; липсва в по-старите парчета */
  acc?: string[];
  like: Record<string, string[]>;
}

export const toneKey = (v: Variant) => toneOf(v) ?? "";
/** записите са малки: по-малко и по-пълни файлове от тези на сериите */
const RELATED_BUCKETS = 256;
export const relatedFile = (slug: string) => `related/${bucketOf(slug, RELATED_BUCKETS)}.json`;

export function relatedRecord(s: Series, pool: Series[], tree: CategoryTree): RelatedRecord {
  const like: Record<string, string[]> = {};
  for (const v of s.variants) like[toneKey(v)] ??= similarOf(s, toneOf(v), pool, tree).map((x) => x.slug);
  const acc = accessoriesOf(s, pool, tree).map((x) => x.slug);
  return { mates: collectionMatesOf(s, pool, tree).map((x) => x.slug), like, ...(acc.length ? { acc } : {}) };
}
