/**
 * Опашката „Каталог → Колекции“ в панела (DECISIONS.md № 139): продуктите от Баня, за които правилата в
 * data/collections.json не намират колекция с доказателство, без решените вече на ръка.
 */
import { sourceCatalog } from "@/lib/catalog";
import { collectionRules } from "@/lib/catalog/collection-rules";
import { groupCollections } from "@/lib/catalog/collections";
import { CategoryTree } from "@/lib/catalog/routes";
import type { AdminStore } from "../store/types";

export async function collectionReviewFor(store: AdminStore) {
  const [series, categories, records] = await Promise.all([sourceCatalog.listSeries(), sourceCatalog.categories(), store.catalog.records()]);
  const tree = new CategoryTree(categories);
  // ръчните решения: записът се намира по id или по код на вариант
  const byKey = new Map<string, string>();
  const byCode = new Map<string, string>();
  for (const record of records) {
    const ref = record.published?.collectionRef;
    if (!ref) continue;
    byKey.set(record.key, ref);
    for (const code of record.codes) byCode.set(code, ref);
  }
  const decided = new Set<string>();
  const withManual = series.map((one) => {
    const ref = byKey.get(one.id) ?? one.variants.map((variant) => byCode.get(variant.code)).find(Boolean);
    if (!ref) return one;
    decided.add(one.id);
    return { ...one, collectionRef: ref };
  });
  const report = groupCollections(withManual.filter((one) => !one.unlisted), (id) => tree.root(id)?.id, collectionRules);
  const options = Object.entries(collectionRules.names)
    .flatMap(([brand, names]) => names.map((name) => ({ value: `${brand}|${name}`, label: `${brand} ${name}`, brand })))
    .sort((a, b) => a.label.localeCompare(b.label, "bg"));
  return { queue: report.review, options, collections: report.collections.length, decided: decided.size, tree };
}
