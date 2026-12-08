import type { MetadataRoute } from "next";
import { sitemapEntries } from "@/lib/content/sitemap";
import { absoluteUrl } from "@/lib/seo";

/** Насрочените статии влизат сами: картата се опреснява на всеки час */
export const revalidate = 3600;

/** sitemap.xml (решение 13): списъкът е в lib/content/sitemap.ts, същият, който панелът показва. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return (await sitemapEntries()).map(({ path, priority, lastModified }) => ({
    url: absoluteUrl(path),
    ...(priority !== undefined ? { priority } : {}),
    ...(lastModified ? { lastModified } : {}),
  }));
}
