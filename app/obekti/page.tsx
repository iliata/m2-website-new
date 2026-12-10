import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { RevealRoot } from "@/components/home/FrontMotion";
import { ArrowIcon } from "@/components/icons";
import { Lines, VisitBand } from "@/components/pages/PageBits";
import { JsonLd } from "@/components/seo/JsonLd";
import { catalogText } from "@/content/catalog";
import { segments, segmentText as t } from "@/content/segments";
import { catalog } from "@/lib/catalog";
import { segmentTotals } from "@/lib/catalog/segment-page";
import { breadcrumbLd } from "@/lib/seo";
import "@/styles/front.css";
import "@/styles/pages.css";

export const metadata: Metadata = {
  title: `${t.indexTitle}: дом, офис, училище, хотел, магазин — ${t.metaSuffix}`,
  description: t.indexLead,
  alternates: { canonical: t.indexHref },
};

/** „По вид обект“ (DECISIONS.md № 54): видовете обекти със снимка и броя на подходящите продукти */
export default async function SegmentsIndex() {
  const totals = segmentTotals(await catalog.listSeries());
  return (
    <>
      <JsonLd
        data={breadcrumbLd([
          { name: catalogText.breadcrumbHome, href: "/" },
          { name: t.indexTitle, href: t.indexHref },
        ])}
      />
      <Header />
      <main id="main" className="fx pg rm sg">
        <RevealRoot />
        <section className="wrap rm-hero" aria-labelledby="sg-title">
          <div className="rm-hero-copy">
            <Lines as="h1" id="sg-title" lines={[t.indexTitle]} className="fx-title pg-title" />
          </div>
          <p className="fx-text pg-enter" style={{ "--i": 2 } as React.CSSProperties}>{t.indexLead}</p>
        </section>

        <section className="wrap sg-grid" aria-label={t.indexTitle}>
          {segments.map((s, i) => (
            <Link key={s.id} prefetch={false} href={`/obekti/${s.id}`} className="fx-room sg-card" data-rv style={{ "--i": i % 4 } as React.CSSProperties}>
              <span className="fx-room-photo">
                <Image src={s.photo.src} alt={s.photo.alt} fill priority={i < 4} sizes="(max-width: 760px) 92vw, (max-width: 1100px) 46vw, 24vw" quality={65} />
              </span>
              <span className="fx-room-name">{s.label} <ArrowIcon /></span>
              <span className="fx-room-suits">{t.count(totals[s.id] ?? 0)}</span>
            </Link>
          ))}
        </section>

        <p className="wrap sg-basis sg-basis-end">{t.basis}</p>

        <VisitBand />
      </main>
      <Footer />
    </>
  );
}
