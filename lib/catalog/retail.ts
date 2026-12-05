import products from "@/data/products.json";
import type { CategoryTree } from "./routes";
import type { Pick } from "./showcase";
import type { Series } from "./types";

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

const clearanceIds = new Set(products.filter((product) => product.listedIn.includes("cat-284")).map((product) => product.id));

export function offerPicks(series: Series[], section?: string, clearance = false): Pick[] {
  return series.flatMap((item) => {
    if (section && item.sectionId !== section) return [];
    return item.variants
      .filter((variant) => variant.isPromo && (!clearance || clearanceIds.has(variant.id)))
      .map((variant) => ({ series: item, variant }));
  });
}
