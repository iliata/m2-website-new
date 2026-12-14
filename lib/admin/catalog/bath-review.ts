/**
 * Опашката за преглед на Баня в панела: правилата от data/bath-review-rules.json върху продуктите от източника,
 * без тези, за които собственикът вече е записал категория (lib/catalog/bath-review.ts).
 */
import rules from "@/data/bath-review-rules.json";
import { sourceCatalog } from "@/lib/catalog";
import { bathReviewQueue, type BathReviewRules } from "@/lib/catalog/bath-review";
import type { AdminStore } from "../store/types";

export const bathRules = rules as unknown as BathReviewRules;

export async function bathReviewFor(store: AdminStore) {
  const [series, categories, records] = await Promise.all([sourceCatalog.listSeries(), sourceCatalog.categories(), store.catalog.records()]);
  // решен е продуктът с публикувана категория в панела; записът се намира по id или по код на вариант
  const keys = new Set<string>();
  const codes = new Set<string>();
  for (const record of records) {
    if (!record.published?.categoryId) continue;
    keys.add(record.key);
    for (const code of record.codes) codes.add(code);
  }
  const decided = new Set(series.filter((one) => keys.has(one.id) || one.variants.some((variant) => codes.has(variant.code))).map((one) => one.id));
  const children = categories.filter((category) => category.parentId === bathRules.parent).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  return { queue: bathReviewQueue(series, categories, bathRules, decided), children, series, categories };
}
