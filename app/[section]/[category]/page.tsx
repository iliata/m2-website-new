import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { CatalogView } from "@/components/catalog/CatalogView";
import { sectionLead } from "@/content/catalog";
import { site } from "@/content/site";
import { catalog } from "@/lib/catalog";
import { seoOverride } from "@/lib/content";
import { leadSentence } from "@/lib/catalog/description";
import { CategoryTree, anyCategoryHref, categoryHref, sectionBySlug } from "@/lib/catalog/routes";

type Props = { params: Promise<{ section: string; category: string }> };

async function load(sectionSlug: string, categorySlug: string) {
  const section = sectionBySlug(sectionSlug);
  if (!section) return null;
  const tree = new CategoryTree(await catalog.categories());
  const root = tree.bySlugIn(categorySlug);
  if (!root || root.parentId || root.sectionId !== section.id) return null;
  return { section, tree, root };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await params;
  const found = await load(p.section, p.category);
  if (!found) return {};
  // заглавието и описанието от панела (SEO) имат предимство; празно = подразбиращото се
  const seo = await seoOverride(categoryHref(found.root));
  return {
    title: seo.title ?? `${found.root.name} — ${found.section.label} | ${site.name}`,
    description: seo.description ?? ((found.root.description && leadSentence(found.root.description)) || sectionLead[found.section.id]),
    alternates: { canonical: categoryHref(found.root) },
  };
}

/** Категория от първо ниво (подкатегориите са чипове ?vid=). */
export default async function CategoryPage({ params }: Props) {
  const p = await params;
  const found = await load(p.section, p.category);
  if (!found) {
    // подкатегория на мястото на категория (/banya/sifoni от временната подредба преди решение № 88): един 301 към адреса ѝ
    const section = sectionBySlug(p.section);
    const tree = section ? new CategoryTree(await catalog.categories()) : undefined;
    const sub = tree?.bySlugIn(p.category);
    if (tree && sub?.parentId && sub.sectionId === section?.id) permanentRedirect(anyCategoryHref(sub, tree));
    notFound();
  }
  const { section, tree, root } = found;
  // само сериите на тази категория (с подкатегориите ѝ), не целият раздел
  const [scope, rootIds] = await Promise.all([
    catalog.listSeries({ sectionId: section.id, categoryId: root.id, withSubcategories: true }),
    catalog.sectionRoots(section.id),
  ]);
  return <CatalogView section={section} root={root} tree={tree} scope={scope} rootIds={rootIds} />;
}
