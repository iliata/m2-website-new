/**
 * Страницата на колекция (DECISIONS.md № 139) за двата ѝ адреса: в категория от първо ниво
 * (/banya/plochki-granitogres-i-fayans/kolektsiya/<ключ>) и в подкатегория (/banya/sanitaren-fayans/smesiteli/kolektsiya/<ключ>).
 * Същият списък като на категорията, стеснен до моделите на колекцията.
 */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CatalogView } from "@/components/catalog/CatalogView";
import { collectionText } from "@/content/catalog";
import { site } from "@/content/site";
import { catalog } from "@/lib/catalog";
import { loadCollections } from "@/lib/catalog/collection-pages";
import { sectionBySlug } from "@/lib/catalog/routes";

async function find(path: string) {
  const { tree, byPath } = await loadCollections();
  const collection = byPath.get(path);
  if (!collection) return null;
  const category = tree.get(collection.categoryId);
  const root = tree.root(collection.categoryId);
  const section = sectionBySlug(path.split("/")[1]);
  if (!category || !root || !section || root.sectionId !== section.id) return null;
  return { collection, tree, section, root, sub: category.parentId ? category : undefined, list: category };
}

export async function collectionMetadata(path: string): Promise<Metadata> {
  const found = await find(path);
  if (!found) return {};
  const { collection, list } = found;
  return {
    title: `${collectionText.title(collection.label, list.name)} | ${site.name}`,
    description: collectionText.description(collection.members.length, collection.label, list.name),
    alternates: { canonical: path },
  };
}

export async function CollectionPage({ path }: { path: string }) {
  const found = await find(path);
  if (!found) notFound();
  const { collection, tree, section, root, sub } = found;
  const [scope, rootIds] = await Promise.all([
    catalog.listSeries({ sectionId: section.id, categoryId: root.id, withSubcategories: true }),
    catalog.sectionRoots(section.id),
  ]);
  return <CatalogView section={section} root={root} sub={sub} tree={tree} scope={scope} rootIds={rootIds} collection={collection} />;
}
