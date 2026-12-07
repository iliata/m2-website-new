import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { SeriesView } from "@/components/catalog/SeriesView";
import { site } from "@/content/site";
import { catalog } from "@/lib/catalog";
import { leadSentence } from "@/lib/catalog/description";
import { CategoryTree, sectionBySlug, seriesHref } from "@/lib/catalog/routes";
import { variantName } from "@/lib/catalog/query";
import { isVisualizerReady } from "@/lib/catalog/visualizer";
import { inquiryLive } from "@/lib/inquiry";

type Props = {
  params: Promise<{ section: string; category: string; series: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function load(p: { section: string; category: string; series: string }, tsvyat?: string) {
  const section = sectionBySlug(p.section);
  if (!section) return null;
  const series = await catalog.getSeries(p.series);
  if (!series || series.sectionId !== section.id) return null;
  const tree = new CategoryTree(await catalog.categories());
  const root = tree.root(series.categoryId);
  if (!root) return null;
  const variant = series.variants.find((v) => v.slug === tsvyat) ?? series.variants[0];
  return { section, series, tree, root, variant, wrongCategory: root.slug !== p.category };
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const found = await load(await params, one((await searchParams).tsvyat));
  if (!found) return {};
  const { series: s, variant: v, root, tree } = found;
  const name = variantName(s, v);
  return {
    // заглавието и описанието от панела (полета на сайта) имат предимство пред автоматичните
    title: s.seo?.title ?? `${name} — ${root.name} | ${site.name}`,
    description: s.seo?.description ?? v.lead ?? leadSentence(s.description) ?? `${name}: ${root.name.toLowerCase()} в шоурума на ${site.name} в София.`,
    // каноничният адрес е серията (решение 1)
    alternates: { canonical: seriesHref(s, tree) },
    openGraph: v.images[0] ? { images: [{ url: v.images[0] }] } : undefined,
  };
}

export default async function SeriesPage({ params, searchParams }: Props) {
  const p = await params;
  const query = await searchParams;
  const tsvyat = one(query.tsvyat);
  const found = await load(p, tsvyat);
  if (!found) notFound();
  const { section, series, tree, root, variant } = found;
  if (found.wrongCategory) permanentRedirect(seriesHref(series, tree, variant));
  const [sectionSeries, visualizerReady] = await Promise.all([catalog.listSeries({ sectionId: section.id }), isVisualizerReady(variant.id)]);
  return (
    <SeriesView
      section={section}
      root={root}
      tree={tree}
      series={series}
      variant={variant}
      sectionSeries={sectionSeries}
      visualizerReady={visualizerReady}
      inquiryLive={inquiryLive()}
      patternOpen={one(query.sharka) === "1"}
    />
  );
}
