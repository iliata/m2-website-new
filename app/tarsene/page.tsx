import type { Metadata } from "next";
import Link from "next/link";
import { SearchBrowser } from "@/components/catalog/browse/SearchBrowser";
import { SearchQuery } from "@/components/catalog/browse/SearchQuery";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { PhoneIcon, PinIcon, SearchIcon } from "@/components/icons";
import { sections } from "@/config/sections";
import { catalogText } from "@/content/catalog";
import { indexUrl } from "@/lib/catalog/facets/files";
import { mainNav } from "@/content/navigation";
import { searchStart } from "@/content/pages";
import { segments } from "@/content/segments";
import { searchText as t } from "@/content/search";
import { actions, site } from "@/content/site";
import "@/styles/pages.css";
import "@/styles/catalog-lists.css";
import "@/styles/cards.css";

const showroomHref = actions.showroom.href;

export const metadata: Metadata = {
  title: `${t.title} — ${site.name}`,
  description: t.metaDescription,
  // резултатите от търсене не се индексират; връзките към продуктите се следват
  robots: { index: false, follow: true },
};

/**
 * Търсенето в целия каталог. Страницата е една и съща за всяка заявка (готов HTML без сървър): заявката от адреса
 * се чете в браузъра и се търси в статичния индекс (решение № 132, components/catalog/browse/SearchBrowser.tsx).
 */
export default function SearchPage() {
  const chips = <>
    <p className="ts-start-label">{searchStart.sections}</p>
    <ul className="ts-chips">
      {sections.map((s) => <li key={s.id}><Link prefetch={false} href={s.href}>{s.label}</Link></li>)}
    </ul>
    <p className="ts-start-label">{searchStart.segments}</p>
    <ul className="ts-chips">
      {segments.map((g) => <li key={g.id}><Link prefetch={false} href={`/obekti/${g.id}`}>{g.label}</Link></li>)}
    </ul>
  </>;
  return (
    <>
      {/* индексът за търсене тръгва заедно със страницата, не след нейния код: на бавна мрежа това са секунди */}
      <link rel="preload" as="fetch" href={indexUrl("search")} crossOrigin="anonymous" />
      <div className="wrap pb-hero-top pt-hero-top">
        <Header />
      </div>
      <main id="main">
        <section className="wrap mt-9 flex flex-col gap-6">
          <div className="flex flex-col gap-3.5">
            <nav aria-label="Път" className="flex flex-wrap items-center gap-2 text-small text-fg-secondary">
              <Link className="lnk font-normal" href="/" prefetch={false}>
                {catalogText.breadcrumbHome}
              </Link>
              <span aria-hidden="true">›</span>
              <span aria-current="page">{t.title}</span>
            </nav>
            <h1 className="up text-page-title">{t.title}</h1>
          </div>
          <form action="/tarsene" method="get" role="search" className="up d1 flex max-w-search items-center gap-2">
            <label className="flex min-h-button flex-1 items-center gap-3 rounded-pill bg-surface px-5">
              <SearchIcon className="size-icon text-fg-secondary" />
              <span className="sr-only">{t.label}</span>
              <SearchQuery placeholder={mainNav.search.placeholder} />
            </label>
            <button type="submit" className="btn btn-p">
              {mainNav.search.submit}
            </button>
          </form>
        </section>

        <section className="wrap mt-12 material-catalog" data-search>
          <SearchBrowser
            start={<div className="ts-start"><p className="max-w-measure-xl text-fg-secondary">{t.start}</p>{chips}</div>}
            none={<div className="ts-start">
              <div className="flex w-full flex-col items-center gap-4 rounded-hero bg-wine-soft px-6 py-18 text-center">
                <p className="text-panel"><SearchQuery as="title" /></p>
                <p className="max-w-measure-xl text-fg-secondary">{t.none.text}</p>
                <p className="text-small text-fg-secondary">
                  {site.showroom.city}, {site.showroom.address}
                </p>
                <div className="flex flex-wrap justify-center gap-3">
                  <Link className="btn btn-p" href={showroomHref} prefetch={false}>
                    <PinIcon /> {t.none.showroom}
                  </Link>
                  <Link className="btn btn-o" href="/pomoshtnik" prefetch={false}>Намерете по стая</Link>
                  <a className="btn btn-o" href={actions.phone.href}>
                    <PhoneIcon /> {site.phone.display}
                  </a>
                </div>
              </div>
              {chips}
            </div>} />
        </section>
      </main>
      <Footer />
    </>
  );
}
