import "server-only";
/**
 * Кои адреси на новия сайт отговарят с 200, без заявка по мрежата: таблица от страниците, разделите, категориите,
 * видимите серии, излезлите статии и помещенията. Проверката на връзките („Провери връзките“) я ползва вместо да
 * отваря адресите, затова никога не пита m2-bg.com или друг сайт.
 */
import { sections } from "@/config/sections";
import { segments } from "@/content/segments";
import { site } from "@/content/site";
import { catalog } from "@/lib/catalog";
import { CategoryTree, categoryHref, seriesHref, subcategoryHref, subcategoryPages } from "@/lib/catalog/routes";
import { editorialPaths } from "@/lib/retail-content";
import { livePosts } from "./index";

/** страниците без параметри (app/**​/page.tsx) */
export const STATIC_PATHS = [
  "/",
  "/produkti",
  "/pomoshtnik",
  "/obekti",
  "/shourum",
  "/vizualizator",
  "/vizualizator/pretsizen-pod",
  "/blog",
  "/kategorii",
  "/kategorii/promotsii",
  "/kategorii/razprodazhba",
  "/tarsene",
  "/sravnenie",
  "/moyata-staya",
  "/zapitvane",
  ...editorialPaths,
] as const;

export type RouteAnswer = { status: 200 } | { status: 308; to: string } | { status: 404 };

export interface RouteResolver {
  resolve(path: string): RouteAnswer;
  /** всички адреси, които отговарят с 200 (без ?tsvyat) */
  size: number;
}

/** само пътят: без домейна на стария или новия сайт, без `#…` и без `?…` */
export function pathOnly(href: string): string | null {
  let h = href.trim();
  // пълен адрес на стария или на новия сайт → само пътят (не се отваря); всеки друг сайт е външна връзка
  const host = new URL(site.url).host.replace(/^www\./, "");
  const abs = /^https?:\/\/(?:www\.)?([^/?#]+)(\/[^#]*)?$/i.exec(h);
  if (abs) {
    if (abs[1].toLowerCase() !== host && abs[1].toLowerCase() !== "m2-bg.com") return null;
    h = abs[2] || "/";
  }
  if (!h.startsWith("/") || h.startsWith("//")) return null;
  h = h.split("#")[0].split("?")[0];
  if (h.length > 1 && h.endsWith("/")) h = h.slice(0, -1);
  try {
    return decodeURI(h);
  } catch {
    return h;
  }
}

export async function createRouteResolver(now: Date = new Date()): Promise<RouteResolver> {
  const [categories, series, posts] = await Promise.all([catalog.categories(), catalog.listSeries(), livePosts(now)]);
  const tree = new CategoryTree(categories);
  const ok = new Set<string>(STATIC_PATHS);
  for (const s of sections) ok.add(s.href);
  for (const c of categories) if (!c.parentId && c.sectionId) ok.add(categoryHref(c));
  for (const c of subcategoryPages(tree, series)) ok.add(subcategoryHref(c, tree)!);
  for (const p of posts) ok.add(`/blog/${p.slug}`);
  for (const g of segments) ok.add(`/obekti/${g.id}`);
  const seriesBySlug = new Map<string, string>();
  for (const s of series) {
    const href = seriesHref(s, tree);
    ok.add(href);
    seriesBySlug.set(s.slug, href);
  }
  const sectionHrefs = new Set(sections.map((s) => s.href));
  return {
    size: ok.size,
    resolve(path) {
      const p = pathOnly(path);
      if (!p) return { status: 404 };
      if (ok.has(p)) return { status: 200 };
      // серия под друга категория: страницата пренасочва (308) към истинския си адрес
      const parts = p.split("/").filter(Boolean);
      if (parts.length === 3 && sectionHrefs.has(`/${parts[0]}`)) {
        const real = seriesBySlug.get(parts[2]);
        if (real && real !== p) return { status: 308, to: real };
      }
      return { status: 404 };
    },
  };
}
