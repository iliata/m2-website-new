import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { SeriesCard } from "@/components/catalog/SeriesCard";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { ArrowIcon, PhoneIcon, PinIcon, SearchIcon } from "@/components/icons";
import { getSection, sections, type SectionId } from "@/config/sections";
import { catalogText } from "@/content/catalog";
import { mainNav } from "@/content/navigation";
import { searchStart } from "@/content/pages";
import { roomProductsHref, rooms } from "@/content/rooms";
import { searchText as t } from "@/content/search";
import { actions, site } from "@/content/site";
import { catalog } from "@/lib/catalog";
import { productLayout } from "@/lib/catalog/presentation";
import { cardVariant, countText, PAGE_SIZE } from "@/lib/catalog/query";
import { CategoryTree, sectionBySlug, seriesHref } from "@/lib/catalog/routes";
import { groupBySection, searchDocs } from "@/lib/catalog/search";
import { exactDoc } from "@/lib/catalog/exact-search";
import { discoveryHref, spokenDiscovery } from "@/lib/catalog/discovery";
import type { Series } from "@/lib/catalog/types";
import "@/styles/pages.css";

type Params = Record<string, string | string[] | undefined>;
type Props = { searchParams: Promise<Params> };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
/** Колко резултата се показват от раздел, когато са групирани */
const PER_GROUP = 8;
const showroomHref = actions.showroom.href;

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const q = one((await searchParams).q).slice(0, 80);
  return {
    title: `${q ? `${t.title}: ${q}` : t.title} — ${site.name}`,
    description: t.metaDescription,
    // резултатите от търсене не се индексират; връзките към продуктите се следват
    robots: { index: false, follow: true },
  };
}

/** Търсенето в целия каталог (преглед К1): по раздели, с чипове за раздел и празно състояние с шоурума. */
export default async function SearchPage({ searchParams }: Props) {
  const params = await searchParams;
  const q = one(params.q).slice(0, 80);
  const section = sectionBySlug(one(params.razdel));
  const page = Math.max(1, Math.min(100, Number(one(params.stranitsa)) || 1));

  const tree = new CategoryTree(await catalog.categories());
  // търси се в индекса (малки редове за всяка серия); самите серии се зареждат само за показаните карти
  const docs = q ? await catalog.searchDocs() : [];
  const exact = q ? exactDoc(docs, q) : undefined;
  const exactHit = exact ? await catalog.getVariant(exact.variantId) : null;
  if (exactHit) redirect(seriesHref(exactHit.series, tree, exactHit.variant));
  const intent = !section && spokenDiscovery(q);
  if (intent) redirect(discoveryHref(intent));
  const hits = q ? searchDocs(docs, q) : [];
  const groups = groupBySection(hits);
  const href = (change: { razdel?: SectionId; stranitsa?: number }) => {
    const p = new URLSearchParams({ q });
    if (change.razdel) p.set("razdel", getSection(change.razdel).href.slice(1));
    if (change.stranitsa && change.stranitsa > 1) p.set("stranitsa", String(change.stranitsa));
    return `/tarsene?${p}`;
  };
  const card = (s: Series, i: number) => {
    const v = cardVariant(s);
    return <SeriesCard key={s.id} series={s} variant={v} href={seriesHref(s, tree, v)} priority={i < 4} layout={productLayout(s, tree)} />;
  };
  const inSection = section ? hits.filter((h) => h.doc.sectionId === section.id) : [];
  const shownHits = section ? inSection.slice(0, page * PAGE_SIZE) : groups.flatMap((g) => g.hits.slice(0, PER_GROUP));
  const loaded = new Map((await Promise.all(shownHits.map((h) => catalog.getSeries(h.doc.slug)))).flatMap((s) => (s ? [[s.slug, s] as const] : [])));
  const seriesOf = (hit: (typeof hits)[number]) => loaded.get(hit.doc.slug);
  const shown = section ? shownHits : [];

  return (
    <>
      <div className="wrap pb-hero-top pt-hero-top">
        <Header />
      </div>
      <main id="main">
        <section className="wrap mt-9 flex flex-col gap-6">
          <div className="flex flex-col gap-3.5">
            <nav aria-label="Път" className="flex flex-wrap items-center gap-2 text-small text-fg-secondary">
              <Link className="lnk font-normal" href="/">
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
              <input
                name="q"
                type="search"
                required
                defaultValue={q}
                placeholder={mainNav.search.placeholder}
                className="h-full w-full bg-transparent text-lead outline-none placeholder:text-fg-secondary"
              />
            </label>
            {section && <input type="hidden" name="razdel" value={section.href.slice(1)} />}
            <button type="submit" className="btn btn-p">
              {mainNav.search.submit}
            </button>
          </form>
        </section>

        <section className="wrap mt-12" aria-live="polite">
          {!q ? (
            <div className="ts-start">
              <p className="max-w-measure-xl text-fg-secondary">{t.start}</p>
              <p className="ts-start-label">{searchStart.sections}</p>
              <ul className="ts-chips">
                {sections.map((s) => <li key={s.id}><Link prefetch={false} href={s.href}>{s.label}</Link></li>)}
              </ul>
              <p className="ts-start-label">{searchStart.rooms}</p>
              <ul className="ts-chips">
                {rooms.map((r) => <li key={r.id}><Link prefetch={false} href={roomProductsHref(r.id)}>{r.label}</Link></li>)}
              </ul>
            </div>
          ) : !hits.length ? (
            <div className="flex flex-col items-center gap-4 rounded-hero bg-wine-soft px-6 py-18 text-center">
              <p className="text-panel">{t.none.title(q)}</p>
              <p className="max-w-measure-xl text-fg-secondary">{t.none.text}</p>
              <p className="text-small text-fg-secondary">
                {site.showroom.city}, {site.showroom.address}
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <Link className="btn btn-p" href={showroomHref}>
                  <PinIcon /> {t.none.showroom}
                </Link>
                <Link className="btn btn-o" href="/pomoshtnik">Намерете по стая</Link>
                <a className="btn btn-o" href={actions.phone.href}>
                  <PhoneIcon /> {site.phone.display}
                </a>
              </div>
            </div>
          ) : (
            <>
              <p className="text-fg-secondary">{t.found(countText(hits.length), q)}</p>
              {groups.length > 1 && (
                <nav aria-label={catalogText.groups.type} className="chip-row mt-5 gap-2">
                  <Link className="chip" href={href({})} aria-current={!section ? "page" : undefined}>
                    {t.all} · {hits.length.toLocaleString("bg-BG")}
                  </Link>
                  {groups.map((g) => (
                    <Link key={g.sectionId} className="chip" href={href({ razdel: g.sectionId })} aria-current={section?.id === g.sectionId ? "page" : undefined}>
                      {getSection(g.sectionId).label} · {g.hits.length.toLocaleString("bg-BG")}
                    </Link>
                  ))}
                </nav>
              )}

              {section ? (
                <div className="mt-10">
                  <div className="grid-catalog gap-x-6 gap-y-11 max-sm:gap-x-4 max-sm:gap-y-8">{shown.map((h, i) => { const s = seriesOf(h); return s ? card(s, i) : null; })}</div>
                  {inSection.length > shown.length && (
                    <div className="mt-12 flex justify-center">
                      <Link className="btn btn-o" href={href({ razdel: section.id, stranitsa: page + 1 })} scroll={false}>
                        {t.more} <ArrowIcon />
                      </Link>
                    </div>
                  )}
                </div>
              ) : (
                groups.map((g, gi) => {
                  const label = getSection(g.sectionId).label;
                  return (
                    <section key={g.sectionId} aria-labelledby={`t-${g.sectionId}`} className="mt-14">
                      <div className="mb-8 flex flex-wrap items-baseline justify-between gap-3">
                        <h2 id={`t-${g.sectionId}`} className="h2">
                          {label} <span className="text-fg-secondary">· {g.hits.length.toLocaleString("bg-BG")}</span>
                        </h2>
                        {g.hits.length > PER_GROUP && (
                          <Link className="lnk inline-flex items-center gap-2" href={href({ razdel: g.sectionId })}>
                            {t.moreIn(g.hits.length.toLocaleString("bg-BG"), label)} <ArrowIcon />
                          </Link>
                        )}
                      </div>
                      <div className="grid-catalog gap-x-6 gap-y-11 max-sm:gap-x-4 max-sm:gap-y-8">
                        {g.hits.slice(0, PER_GROUP).map((h, i) => { const s = seriesOf(h); return s ? card(s, gi === 0 ? i : 99) : null; })}
                      </div>
                    </section>
                  );
                })
              )}
            </>
          )}
        </section>
      </main>
      <Footer />
    </>
  );
}
