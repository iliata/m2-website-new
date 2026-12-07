import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Denied } from "@/components/admin/Denied";
import { SeriesCard } from "@/components/catalog/SeriesCard";
import { catalogAdminText } from "@/content/admin-catalog";
import { draftSeries, loadSeries } from "@/lib/admin/catalog/view";
import { requirePage } from "@/lib/admin/guard";
import { productLayout } from "@/lib/catalog/presentation";
import { cardVariant } from "@/lib/catalog/query";
import { seriesHref } from "@/lib/catalog/routes";

export const metadata: Metadata = { title: "Преглед на чернова" };

const t = catalogAdminText.previewPage;

/** „Преглед на сайта“: истинската карта от каталога и истинската страница на продукта, с черновата върху тях. */
export default async function DraftPreviewPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { store, denied } = await requirePage("catalog.read", "catalog.preview");
  if (denied) return <Denied />;
  const found = await loadSeries(slug);
  if (!found) notFound();
  const { series: shown, hasDraft } = await draftSeries(store, found.series, found.categories);
  const editor = `/admin/katalog/serii/${slug}`;
  return (
    <>
      <nav aria-label="Път" className="ad-crumbs">
        <Link href={editor} className="ad-link">← {t.back}</Link>
      </nav>
      <header className="ad-head">
        <div>
          <h1 className="ad-title">{t.title}</h1>
          <p className="ad-muted">{hasDraft ? t.lead : t.noDraft}</p>
        </div>
      </header>
      {!shown ? (
        <p className="ad-empty-line">{t.hidden}</p>
      ) : (
        <>
          <section className="ad-card" aria-labelledby="pv-card">
            <h2 id="pv-card" className="ad-h2">{t.card}</h2>
            <div className="ad-preview-card ad-site-preview">
              <SeriesCard series={shown} variant={cardVariant(shown)} href={seriesHref(shown, found.tree)} layout={productLayout(shown, found.tree)} />
            </div>
          </section>
          <section className="ad-card" aria-labelledby="pv-page">
            <h2 id="pv-page" className="ad-h2">{t.page}</h2>
            <iframe src={`/admin/pregled/${slug}`} title={t.page} className="ad-preview-frame" loading="lazy" />
          </section>
        </>
      )}
    </>
  );
}
