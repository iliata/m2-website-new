import "server-only";
/**
 * Адресите в sitemap.xml (решение 13): началната, „По вид обект“, разделите, категориите от първо ниво, всички видими
 * серии и само излезлите статии. Същият списък се показва в панела („Карта на сайта“), за да се види броят и
 * проверката им. Само публикувани канонични адреси: без насрочени статии, без скрити серии, без пренасочвания.
 */
import { sections } from "@/config/sections";
import { segments } from "@/content/segments";
import { catalog } from "@/lib/catalog";
import { collectionsWithPages } from "@/lib/catalog/collection-paths";
import { CategoryTree, categoryHref, seriesHref, subcategoryHref, subcategoryPages } from "@/lib/catalog/routes";
import { editorialPaths } from "@/lib/retail-content";
import { livePosts } from "./index";

export interface SitemapEntry {
  path: string;
  priority?: number;
  lastModified?: string;
}

export async function sitemapEntries(now: Date = new Date()): Promise<SitemapEntry[]> {
  const [categories, series, posts] = await Promise.all([catalog.categories(), catalog.listSeries(), livePosts(now)]);
  const tree = new CategoryTree(categories);
  const withSeries = new Set(series.map((s) => tree.root(s.categoryId)?.id));
  return [
    { path: "/", priority: 1 },
    { path: "/produkti", priority: 0.6 },
    { path: "/pomoshtnik", priority: 0.6 },
    { path: "/obekti", priority: 0.7 },
    ...["/shourum", "/vizualizator", "/blog", "/kategorii/promotsii", "/kategorii/razprodazhba", ...editorialPaths].map((path) => ({ path })),
    ...posts.map((post) => ({ path: `/blog/${post.slug}`, lastModified: post.date || undefined })),
    ...segments.map((g) => ({ path: `/obekti/${g.id}`, priority: 0.7 })),
    ...sections.map((s) => ({ path: s.href, priority: 0.8 })),
    ...categories.filter((c) => !c.parentId && c.sectionId && withSeries.has(c.id)).map((c) => ({ path: categoryHref(c), priority: 0.7 })),
    ...subcategoryPages(tree, series).map((c) => ({ path: subcategoryHref(c, tree)!, priority: 0.6 })),
    ...collectionsWithPages(tree, series).collections.map(({ href }) => ({ path: href, priority: 0.6 })),
    ...series.map((s) => ({ path: seriesHref(s, tree), priority: 0.5 })),
  ];
}
