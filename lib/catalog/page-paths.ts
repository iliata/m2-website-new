/**
 * Адресите на страниците на каталога, които сборката за Cloudflare записва като готови страници
 * (scripts/build-shards.ts → `.shards/pages.json` → scripts/cf-build.mjs).
 *
 * Чиста функция върху категориите и сериите. Ключът на всяка страница идва от същото правило, по което Worker-ът
 * я търси (lib/routing/snapshots.ts): страница, която правилото не разпознава, не се записва.
 */
import { sections } from "@/config/sections";
import { snapshotKey } from "@/lib/routing/snapshots";
import { collectionsWithPages } from "./collection-paths";
import { CategoryTree, subcategoryHref, subcategoryPages } from "./routes";
import type { Category, Series } from "./types";

/** страниците извън каталога, които четат параметри от адреса и затова Next не ги рисува при сборката */
const OTHER = ["/tarsene", "/pomoshtnik", "/vizualizator", "/sravnenie", "/moyata-staya", "/kategorii/promotsii", "/kategorii/razprodazhba"];

export interface PagePath {
  /** адресът, който се отваря при сборката */
  url: string;
  /** ключът на готовата страница (lib/routing/snapshots.ts) */
  key: string;
  kind: "section" | "category" | "series" | "variant" | "other";
}

export function catalogPagePaths(categories: Category[], series: Series[]): PagePath[] {
  const tree = new CategoryTree(categories);
  const slugOf = new Map(sections.map((s) => [s.id, s.href.slice(1)]));
  const pages: PagePath[] = OTHER.map((url) => ({ url, key: url, kind: "other" }));
  for (const section of sections) {
    const base = section.href;
    pages.push({ url: base, key: base, kind: "section" });
    for (const root of tree.roots(section.id)) pages.push({ url: `${base}/${root.slug}`, key: `${base}/${root.slug}`, kind: "category" });
  }
  // подкатегориите със своя страница (банята, решение 64)
  for (const c of subcategoryPages(tree, series)) {
    const url = subcategoryHref(c, tree)!;
    pages.push({ url, key: url, kind: "category" });
  }
  // страниците на колекциите в Баня (решение № 139)
  for (const { href } of collectionsWithPages(tree, series).collections) pages.push({ url: href, key: href, kind: "category" });
  for (const s of series) {
    const section = s.sectionId && slugOf.get(s.sectionId);
    const category = tree.root(s.categoryId)?.slug;
    if (!section || !category) continue;
    const url = `/${section}/${category}/${s.slug}`;
    pages.push({ url, key: url, kind: "series" });
    // всеки цвят и размер на сериите с повече от един вариант
    if (s.variants.length > 1) {
      for (const v of s.variants) {
        const key = snapshotKey(url, new URLSearchParams({ tsvyat: v.slug }));
        if (key) pages.push({ url: `${url}?tsvyat=${encodeURIComponent(v.slug)}`, key, kind: "variant" });
      }
    }
  }
  return pages;
}
