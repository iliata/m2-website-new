import type { Metadata } from "next";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { SectionsGrid } from "@/components/home/SectionsGrid";
import { catalogText } from "@/content/catalog";
import { site } from "@/content/site";

export const metadata: Metadata = {
  title: `Продукти — ${site.name}`,
  description: site.tagline,
  alternates: { canonical: "/produkti" },
};

/** Всички продукти = шестте раздела (бутонът „Разгледайте продуктите“ на началната страница). */
export default function ProductsPage() {
  return (
    <>
      <div className="wrap pb-hero-top pt-hero-top">
        <Header />
      </div>
      <main id="main">
        <section className="wrap mt-9 flex flex-col gap-3.5">
          <nav aria-label="Път" className="flex flex-wrap items-center gap-2 text-small text-fg-secondary">
            <Link className="lnk font-normal" href="/">
              {catalogText.breadcrumbHome}
            </Link>
            <span aria-hidden="true">›</span>
            <span aria-current="page">Продукти</span>
          </nav>
          <h1 className="up text-page-title">Продукти</h1>
        </section>
        <SectionsGrid onPage />
      </main>
      <Footer />
    </>
  );
}
