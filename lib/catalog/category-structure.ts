/**
 * Категориите над данните от стария сайт (правило на собственика № 88, отменя № 64–70): дървото е точно това на
 * m2-bg.com — същите имена, подредба и родители. Правилата в `data/category-structure.json` не сменят дървото:
 *
 *  - `subcategoryPages`: подкатегориите на тези категории имат свои адреси (/банята/санитарен-фаянс/смесители);
 *  - `typeToChild`: продуктите, изброени на стария сайт само в родителя, отиват в подкатегорията със същото име
 *    като полето им „Тип“ от стария сайт (точно съвпадение, без значение от главните букви). Иначе остават в
 *    родителя, както на стария сайт, и влизат в списъка за преглед. Името на продукта не се гледа;
 *  - `unlisted`: продукти с адрес и търсене, но без място в списъците на категориите (разпродажбата и аксесоарите
 *    към облицовките).
 *
 * Прилага се при `npm run catalog` (scripts/build-catalog.ts). Чисти функции.
 */
import type { Category, Product, Series } from "./types";

export interface EmptyOldCategory {
  id: string;
  name: string;
  parentId: string;
  /** адресът на стария сайт */
  path: string;
}

export interface CategoryStructure {
  subcategoryPages: string[];
  typeToChild: { parents: string[] };
  unlisted: { clearanceCategories: string[]; accessorySeries: string[] };
  emptyOldCategories: { items: EmptyOldCategory[] };
}

/** Категориите с отбелязаните страници на подкатегориите. Дървото не се пипа. Идемпотентна. */
export function restructureCategories(categories: Category[], rules: CategoryStructure): Category[] {
  const pages = new Set(rules.subcategoryPages);
  return categories.map((c) => (pages.has(c.id) ? { ...c, childPages: true } : { ...c }));
}

const norm = (s: string) => s.trim().replace(/\s+/g, " ").toLocaleLowerCase("bg");

export interface TypePlacement {
  /** подкатегория → колко продукта отидоха в нея по „Тип“ */
  moved: Record<string, number>;
  /** без точно съвпадение: остават в родителя */
  review: { id: string; name: string; parentId: string; type: string | null }[];
}

/**
 * Мести продуктите (на място) по полето „Тип“. Само продукти, чиято категория на стария сайт е някой от родителите
 * и които не са изброени в никоя от подкатегориите му.
 */
export function placeByType(products: Product[], categories: Category[], rules: CategoryStructure): TypePlacement {
  const report: TypePlacement = { moved: {}, review: [] };
  for (const parentId of rules.typeToChild.parents) {
    const children = categories.filter((c) => c.parentId === parentId);
    const childIds = new Set(children.map((c) => c.id));
    const byName = new Map(children.map((c) => [norm(c.name), c]));
    for (const p of products) {
      if (p.categoryId !== parentId || (p.listedIn ?? []).some((id) => childIds.has(id))) continue;
      const type = typeof p.attributes?.["Тип"] === "string" ? (p.attributes["Тип"] as string) : null;
      const child = type ? byName.get(norm(type)) : undefined;
      if (child) {
        p.categoryId = child.id;
        report.moved[child.id] = (report.moved[child.id] ?? 0) + 1;
      } else report.review.push({ id: p.id, name: p.name, parentId, type });
    }
  }
  return report;
}

/** Отбелязва сериите без място в списъците. Преди `assignHomeCategory`: тогава разпродажбата е още в своята категория. */
export function markUnlisted(series: Series[], rules: CategoryStructure): void {
  const clearance = new Set(rules.unlisted.clearanceCategories);
  const accessory = new Set(rules.unlisted.accessorySeries);
  for (const s of series) {
    if (clearance.has(s.categoryId)) s.unlisted = "clearance";
    else if (accessory.has(s.slug)) s.unlisted = "accessory";
    else delete s.unlisted;
  }
}
