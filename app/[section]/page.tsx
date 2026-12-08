import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CatalogView } from "@/components/catalog/CatalogView";
import { sections } from "@/config/sections";
import { accessoryCategories, sectionLead } from "@/content/catalog";
import { site } from "@/content/site";
import { catalog } from "@/lib/catalog";
import { seoOverride } from "@/lib/content";
import { parseQuery } from "@/lib/catalog/query";
import { CategoryTree, sectionBySlug } from "@/lib/catalog/routes";

type Props = { params: Promise<{ section: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export const generateStaticParams = () => sections.map((s) => ({ section: s.href.slice(1) }));
export const dynamicParams = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const section = sectionBySlug((await params).section);
  if (!section) return {};
  // заглавието и описанието от панела (SEO) имат предимство; празно = подразбиращото се
  const seo = await seoOverride(section.href);
  return {
    title: seo.title ?? `${section.label} — ${site.name}`,
    description: seo.description ?? sectionLead[section.id],
    alternates: { canonical: section.href },
  };
}

/** Раздел: всички серии без аксесоарите (те са в своите категории). */
export default async function SectionPage({ params, searchParams }: Props) {
  const section = sectionBySlug((await params).section);
  if (!section) notFound();
  const [categories, series] = await Promise.all([catalog.categories(), catalog.listSeries({ sectionId: section.id })]);
  const tree = new CategoryTree(categories);
  const scope = series.filter((s) => !accessoryCategories.includes(tree.root(s.categoryId)?.slug ?? ""));
  return <CatalogView section={section} tree={tree} scope={scope} sectionSeries={series} query={parseQuery(await searchParams)} />;
}
