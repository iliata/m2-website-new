import clearance from "@/data/clearance.json";
import type { CategoryTree } from "./routes";
import type { Pick } from "./showcase";
import type { Series } from "./types";
import { promoOf } from "./price";

export function editorialPicks(series: Series[], tree: CategoryTree, limit: number): Pick[] {
  const selected: Pick[] = [];
  const groups = [
    { section: "floors", match: /паркет/iu },
    { section: "doors", match: /врати/iu },
    { section: "bath", match: /плочки/iu },
    { section: "walls", match: /облицовки/iu },
  ];
  for (const { section, match } of groups) {
    if (selected.length >= limit) break;
    const pool = series.filter((item) => item.sectionId === section && match.test(tree.root(item.categoryId)?.name ?? ""));
    for (const item of pool) {
      const variant = item.variants.find((option) => option.images.length > 1 && option.price && !option.isPromo);
      if (!variant) continue;
      selected.push({ series: item, variant });
      break;
    }
  }
  return selected;
}

/**
 * Продуктите от „Разпродажба“ на стария сайт (категория cat-284). Списъкът е `data/clearance.json`: малък файл,
 * който `npm run catalog` пише от `data/products.json` (21 MB, не влиза в сборката).
 */
const clearanceIds = new Set(clearance as string[]);

export function offerPicks(series: Series[], section?: string, clearance = false): Pick[] {
  return series.flatMap((item) => {
    if (section && item.sectionId !== section) return [];
    return item.variants
      // „Разпродажба“: списъкът от стария сайт; „Промоции“: само с промоционална и редовна цена в данните (етап О3)
      .filter((variant) => (clearance ? variant.isPromo && clearanceIds.has(variant.id) : !!promoOf(variant)))
      .map((variant) => ({ series: item, variant }));
  });
}
