import type { MetadataRoute } from "next";
import { sections } from "@/config/sections";
import { rooms } from "@/content/rooms";
import { catalog } from "@/lib/catalog";
import { CategoryTree, categoryHref, seriesHref } from "@/lib/catalog/routes";
import { absoluteUrl } from "@/lib/seo";
import { editorialPaths, posts } from "@/lib/retail-content";

/** sitemap.xml (решение 13): началната, помещенията (Фаза 5), разделите, категориите от първо ниво и всички серии. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [categories, series] = await Promise.all([catalog.categories(), catalog.listSeries()]);
  const tree = new CategoryTree(categories);
  const withSeries = new Set(series.map((s) => tree.root(s.categoryId)?.id));
  return [
    { url: absoluteUrl("/"), priority: 1 },
    { url: absoluteUrl("/produkti"), priority: 0.6 },
    { url: absoluteUrl("/pomoshtnik"), priority: 0.6 },
    { url: absoluteUrl("/pomeshtenia"), priority: 0.7 },
    ...["/shourum", "/vizualizator", "/blog", "/kategorii/promotsii", "/kategorii/razprodazhba", ...editorialPaths].map((path) => ({ url: absoluteUrl(path) })),
    ...posts.map((post) => ({ url: absoluteUrl(`/blog/${post.slug}`), lastModified: post.date || undefined })),
    ...rooms.map((r) => ({ url: absoluteUrl(`/pomeshtenia/${r.id}`), priority: 0.7 })),
    ...sections.map((s) => ({ url: absoluteUrl(s.href), priority: 0.8 })),
    ...categories.filter((c) => !c.parentId && c.sectionId && withSeries.has(c.id)).map((c) => ({ url: absoluteUrl(categoryHref(c)), priority: 0.7 })),
    ...series.map((s) => ({ url: absoluteUrl(seriesHref(s, tree)), priority: 0.5 })),
  ];
}
