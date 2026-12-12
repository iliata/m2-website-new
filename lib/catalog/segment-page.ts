/**
 * Подредбата на страницата „По вид обект“ (/obekti/<вид>): продуктите на вида обект, групирани по категорията от
 * първо ниво (онази, в която живее адресът на продукта), по реда на разделите и после по броя.
 */
import type { CategoryTree } from "./routes";
import type { SectionId } from "@/config/sections";
import type { Category, Series } from "./types";

export interface SegmentGroup {
  root: Category;
  series: Series[];
  total: number;
}

export function segmentGroups(all: Series[], segment: string, tree: CategoryTree, sectionOrder: readonly SectionId[]): SegmentGroup[] {
  const byRoot = new Map<string, SegmentGroup>();
  for (const s of all) {
    if (s.unlisted) continue;
    if (!s.segments?.includes(segment)) continue;
    const root = tree.root(s.categoryId);
    if (!root) continue;
    const g = byRoot.get(root.id) ?? { root, series: [], total: 0 };
    g.series.push(s);
    g.total++;
    byRoot.set(root.id, g);
  }
  const rank = (g: SegmentGroup) => {
    const i = g.root.sectionId ? sectionOrder.indexOf(g.root.sectionId) : -1;
    return i < 0 ? sectionOrder.length : i;
  };
  return [...byRoot.values()].sort((a, b) => rank(a) - rank(b) || b.total - a.total || a.root.name.localeCompare(b.root.name, "bg"));
}

/** Броят на продуктите за всеки вид обект (за индекса и менюто) */
export function segmentTotals(all: Series[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of all) if (!s.unlisted) for (const id of s.segments ?? []) out[id] = (out[id] ?? 0) + 1;
  return out;
}
