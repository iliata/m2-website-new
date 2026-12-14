/**
 * Кой ред в кой файл на статичния индекс е (DECISIONS.md № 131). Един файл на категория от първо ниво; голяма
 * категория се дели по подкатегориите си, за да тегли страницата на „Смесители“ само смесителите.
 * Правилото е едно и също при записа на файловете и при рисуването на страниците.
 */
import { isListed, type CategoryTree } from "../routes";
import type { Series } from "../types";

/** Категориите от първо ниво, които се делят по подкатегория (над ~600 KB в един файл): „Санитарен фаянс“ */
export const SPLIT_ROOTS = new Set(["cat-280"]);
/**
 * Над толкова знаци в един файл проверката при сборката спира и иска категорията да влезе в SPLIT_ROOTS.
 * Най-големият файл днес е „Смесители“ (1 494 продукта, ~1,3 MB без компресия, ~150 KB по мрежата).
 */
export const FILE_LIMIT = 1536 * 1024;

/** Името на файла за серията (без разширение) или null, когато серията не е в списъците */
export function fileOf(series: Pick<Series, "categoryId" | "unlisted">, tree: CategoryTree): string | null {
  if (!isListed(series)) return null;
  const root = tree.root(series.categoryId);
  if (!root) return null;
  if (!SPLIT_ROOTS.has(root.id)) return root.id;
  let node = tree.get(series.categoryId);
  while (node && node.parentId && node.parentId !== root.id) node = tree.get(node.parentId);
  return node && node.id !== root.id ? `${root.id}.${node.id}` : `${root.id}.x`;
}

/** Файловете за списък серии, в постоянен ред */
export function filesOf(list: Pick<Series, "categoryId" | "unlisted">[], tree: CategoryTree): string[] {
  const names = new Set<string>();
  for (const series of list) {
    const name = fileOf(series, tree);
    if (name) names.add(name);
  }
  return [...names].sort();
}

export const INDEX_PATH = "/idx";
export const indexUrl = (file: string) => `${INDEX_PATH}/${file}.json`;
