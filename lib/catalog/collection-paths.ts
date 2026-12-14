/**
 * Адресите на колекциите в Баня (DECISIONS.md № 139). Чисти функции върху категориите и сериите: ползват ги
 * страниците, картата на сайта и списъкът с готовите страници за сборката.
 * Адресът е вътре в категорията: `<адрес на списъка>/kolektsiya/<ключ>`.
 */
import { collectionRules } from "./collection-rules";
import { groupCollections, type Collection } from "./collections";
import { CategoryTree, categoryHref, subcategoryHref } from "./routes";
import type { Series } from "./types";

export const COLLECTION_SEGMENT = "kolektsiya";

/** Адресът на списъка, в който е колекцията: подкатегория със своя страница или категория от първо ниво */
export function collectionListHref(categoryId: string, tree: CategoryTree): string | undefined {
  const category = tree.get(categoryId);
  if (!category) return undefined;
  return category.parentId ? subcategoryHref(category, tree) : categoryHref(category);
}

export const collectionHref = (collection: Pick<Collection, "categoryId" | "key">, tree: CategoryTree): string | undefined => {
  const list = collectionListHref(collection.categoryId, tree);
  return list ? `${list}/${COLLECTION_SEGMENT}/${collection.key}` : undefined;
};

/** Колекциите със своя страница и към коя колекция е всяка серия */
export function collectionsWithPages(tree: CategoryTree, series: Series[]) {
  const report = groupCollections(series.filter((s) => !s.unlisted), (id) => tree.root(id)?.id, collectionRules);
  const collections = report.collections.flatMap((collection) => {
    const href = collectionHref(collection, tree);
    return href ? [{ collection, href }] : [];
  });
  return { collections, bySeries: report.bySeries, report };
}
