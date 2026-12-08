import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Denied } from "@/components/admin/Denied";
import { SeriesView } from "@/components/catalog/SeriesView";
import { catalogAdminText } from "@/content/admin-catalog";
import { draftSeries, loadSeries } from "@/lib/admin/catalog/view";
import { requirePage } from "@/lib/admin/guard";
import { catalog } from "@/lib/catalog";
import { getSection } from "@/config/sections";
import { relatedIn } from "@/lib/catalog/related";
import { isVisualizerReady } from "@/lib/catalog/visualizer";

export const metadata: Metadata = { title: "Преглед на чернова" };

/**
 * Страницата на продукта с черновата върху нея, с истинския компонент на сайта. Само за влезли служители; отваря
 * се в рамка от прегледа в панела. В продукционна версия е 404, както целият панел.
 */
export default async function DraftPagePreview({ params }: { params: Promise<{ slug: string }> }) {
  const { store, denied } = await requirePage("catalog.read", "catalog.preview");
  if (denied) return <Denied />;
  const found = await loadSeries((await params).slug);
  if (!found) notFound();
  const { series: shown } = await draftSeries(store, found.series, found.categories);
  if (!shown) return <p className="ad-empty-line">{catalogAdminText.previewPage.hidden}</p>;
  const root = found.tree.root(shown.categoryId);
  if (!root) notFound();
  const variant = shown.variants[0];
  const section = getSection(shown.sectionId);
  const [sectionSeries, visualizerReady] = await Promise.all([catalog.listSeries({ sectionId: section.id }), isVisualizerReady(variant.id)]);
  return (
    <div className="ad-site-preview">
      <SeriesView section={section} root={root} tree={found.tree} series={shown} variant={variant} related={relatedIn(shown, variant, sectionSeries, found.tree)} visualizerReady={visualizerReady && !variant.tryStopped} inquiryLive={false} patternOpen={false} />
    </div>
  );
}
