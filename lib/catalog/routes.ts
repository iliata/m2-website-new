/**
 * Адресите на каталога (решение 1, Фаза 3): /<раздел>/<категория от първо ниво>/<серия>, цветът е ?tsvyat=<вариант>.
 * Чисти функции: категориите идват от CatalogSource.
 */
import { getSection, sections, type SectionConfig, type SectionId } from "@/config/sections";
import type { Category, Series, Variant } from "./types";

export class CategoryTree {
  private byId: Map<string, Category>;
  private bySlug: Map<string, Category>;

  constructor(readonly all: Category[]) {
    this.byId = new Map(all.map((c) => [c.id, c]));
    this.bySlug = new Map(all.map((c) => [c.slug, c]));
  }

  get(id: string) {
    return this.byId.get(id);
  }

  bySlugIn(slug: string) {
    return this.bySlug.get(slug);
  }

  /** Категорията от първо ниво */
  root(id: string): Category | undefined {
    let c = this.byId.get(id);
    while (c?.parentId && this.byId.get(c.parentId)) c = this.byId.get(c.parentId);
    return c;
  }

  children(id: string): Category[] {
    return this.all.filter((c) => c.parentId === id).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }

  /** Категориите от първо ниво на раздела, по реда на стария сайт */
  roots(sectionId: SectionId): Category[] {
    return this.all.filter((c) => !c.parentId && c.sectionId === sectionId).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  }
}

/** Серията е в списъците на категориите (решение № 88): разпродажбата и аксесоарите към облицовките не са */
export const isListed = (s: Pick<Series, "unlisted">): boolean => !s.unlisted;

export const sectionBySlug = (slug: string): SectionConfig | undefined => sections.find((s) => s.href === `/${slug}`);

export function categoryHref(c: Category): string {
  return c.sectionId ? `${getSection(c.sectionId).href}/${c.slug}` : "/";
}

/** Подкатегория със своя страница (решение 64): /<раздел>/<категория>/<подкатегория>; иначе undefined */
export function subcategoryHref(c: Category, tree: CategoryTree): string | undefined {
  const parent = c.parentId ? tree.get(c.parentId) : undefined;
  return parent && !parent.parentId && parent.childPages ? `${categoryHref(parent)}/${c.slug}` : undefined;
}

/** Подкатегориите със своя страница, в които има серии (за картата на сайта и готовите страници) */
export function subcategoryPages(tree: CategoryTree, series: Pick<Series, "categoryId">[]): Category[] {
  const used = new Set<string>();
  for (const s of series) for (let c = tree.get(s.categoryId); c; c = c.parentId ? tree.get(c.parentId) : undefined) used.add(c.id);
  return tree.all.filter((c) => used.has(c.id) && subcategoryHref(c, tree)).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

/** Адресът на всяка категория: своята страница или филтърът ?vid= в категорията от първо ниво */
export function anyCategoryHref(c: Category, tree: CategoryTree): string {
  if (!c.parentId) return categoryHref(c);
  const root = tree.root(c.id) ?? c;
  return subcategoryHref(c, tree) ?? `${categoryHref(root)}?vid=${c.slug}`;
}

export function seriesHref(s: Series, tree: CategoryTree, variant?: Variant): string {
  const root = tree.root(s.categoryId);
  const base = `${getSection(s.sectionId).href}/${root?.slug ?? "drugi"}/${s.slug}`;
  // първият вариант е по подразбиране → без ?tsvyat (един адрес за едно и също съдържание)
  return variant && variant.id !== s.variants[0]?.id ? `${base}?tsvyat=${variant.slug}` : base;
}

/** Категорията на серията и родителите ѝ (slug) — за чиповете за подкатегория */
export const categoryChain = (tree: CategoryTree) => (s: Series): string[] => {
  const out: string[] = [];
  let c = tree.get(s.categoryId);
  while (c) {
    out.push(c.slug);
    c = c.parentId ? tree.get(c.parentId) : undefined;
  }
  return out;
};
