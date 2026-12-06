import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { ArrowIcon, SearchIcon } from "@/components/icons";
import { RevealRoot } from "@/components/home/FrontMotion";
import { Lines, VisitBand } from "@/components/pages/PageBits";
import { sections } from "@/config/sections";
import { catalogPage as t } from "@/content/pages";
import { catalog } from "@/lib/catalog";
import "@/styles/front.css";
import "@/styles/pages.css";

export const metadata: Metadata = {
  title: "Каталог | М2 Флорингс",
  description: "Разгледайте подове, врати, облицовки, плочки, санитария и материали за навън.",
  alternates: { canonical: "/produkti" },
};

const spaced = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, " ");

export default async function ProductsPage() {
  const series = await catalog.listSeries();
  const counts = new Map<string, number>();
  for (const s of series) counts.set(s.sectionId, (counts.get(s.sectionId) ?? 0) + s.variants.length);

  return (
    <>
      <Header />
      <main id="main" className="fx pg">
        <RevealRoot />
        <section className="wrap pk-head" aria-labelledby="pk-title">
          <p className="fx-label pg-enter">{t.label}</p>
          <Lines as="h1" id="pk-title" lines={t.title} className="fx-title pg-title" />
          <div className="pk-tools pg-enter" style={{ "--i": 2 } as React.CSSProperties}>
            <p className="fx-text">{t.lead}</p>
            <form className="pk-search" action="/tarsene" role="search">
              <SearchIcon />
              <input type="search" name="q" placeholder={t.search.placeholder} aria-label={t.search.label} required />
              <button type="submit" className="fx-btn fx-btn-wine">{t.search.submit}</button>
            </form>
            <Link prefetch={false} href={t.helper.href} className="fx-link">{t.helper.label} <ArrowIcon /></Link>
          </div>
        </section>

        <section className="wrap pk-grid" aria-label="Разделите">
          {sections.map((s, i) => {
            const photo = s.image ?? (s.id === "pro" ? t.proPhoto : null);
            const n = counts.get(s.id) ?? 0;
            return (
              <Link key={s.id} prefetch={false} href={s.href} className="pk-card pg-enter" style={{ "--i": 3 + i } as React.CSSProperties}>
                <span className="pk-photo">{photo && <Image src={photo.src} alt="" fill priority={i === 0} sizes="(max-width: 700px) 92vw, (max-width: 1100px) 46vw, 31vw" quality={60} />}</span>
                <span className="pk-copy">
                  <span className="pk-name">{s.label}</span>
                  <span className="pk-note">{s.tagline}</span>
                  {n > 0 && <span className="pk-count">{spaced(n)} {t.products}</span>}
                </span>
                <span className="pk-go" aria-hidden="true"><ArrowIcon /></span>
              </Link>
            );
          })}
        </section>

        <VisitBand variant="products" />
      </main>
      <Footer />
    </>
  );
}
