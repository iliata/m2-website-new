/**
 * Каталогът по _start/catalog.html (Фаза 3, решения 2–6). Сървърен компонент: филтрите са връзки и GET форма,
 * работят без JS, адресът може да се сподели.
 */
import Image from "next/image";
import Link from "next/link";
import { Fragment } from "react";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { ArrowIcon, CubeIcon } from "@/components/icons";
import { JsonLd } from "@/components/seo/JsonLd";
import type { SectionConfig } from "@/config/sections";
import { accessoryCategories, catalogText, filtersBySection, finishLabels, flagLabels, sectionLead, tileShapeLabels, unknownLabels } from "@/content/catalog";
import { roomLabels, toneLabels } from "@/content/characteristics";
import { placeholderImages } from "@/content/placeholder-images";
import { FINISH_IDS, finishOf, TILE_SHAPES } from "@/lib/catalog/bath";
import { leadSentence } from "@/lib/catalog/description";
import { TILE_CATEGORY } from "@/lib/catalog/parse";
import {
  brandSlug,
  type CatalogQuery,
  cardVariant,
  collectionSlug,
  facetScope,
  FLAG_IDS,
  PAGE_SIZE,
  queryHref,
  runQuery,
  TONES,
} from "@/lib/catalog/query";
import { roomsOf } from "@/lib/catalog/rooms";
import { categoryChain, categoryHref, type CategoryTree, seriesHref } from "@/lib/catalog/routes";
import type { Category, RoomKey, Series } from "@/lib/catalog/types";
import { breadcrumbLd } from "@/lib/seo";
import { AutoSubmitSelect } from "./AutoSubmitSelect";
import { SeriesCard } from "./SeriesCard";

const ROOM_ORDER: RoomKey[] = ["hol", "spalnya", "kuhnya", "banya", "koridor", "kabinet", "terasa"];

/** Стойностите на полето по брой (най-честите първо) */
function facet<T extends string>(series: Series[], pick: (s: Series) => T[] | T | null | undefined) {
  const counts = new Map<T, number>();
  for (const s of series) {
    const v = pick(s);
    for (const x of Array.isArray(v) ? v : v ? [v] : []) counts.set(x, (counts.get(x) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "bg"));
}

export function CatalogView({
  section,
  root,
  tree,
  scope,
  sectionSeries,
  query,
}: {
  section: SectionConfig;
  /** Категорията от първо ниво (страницата на категория); липсва на страницата на раздела */
  root?: Category;
  tree: CategoryTree;
  /** Сериите, от които се избира (раздел без аксесоарите или една категория) */
  scope: Series[];
  /** Всички серии на раздела — за броя по категории в чиповете */
  sectionSeries: Series[];
  query: CatalogQuery;
}) {
  const base = root ? categoryHref(root) : section.href;
  const show = filtersBySection[section.id];
  const chain = categoryChain(tree);
  const result = runQuery(scope, query, chain);
  const title = root?.name ?? section.label;
  const lead = (root?.description && leadSentence(root.description)) || sectionLead[section.id];

  // Чипове за вид: категориите от първо ниво с продукти; аксесоарите отделно, накрая
  const rootCount = new Map<string, number>();
  for (const s of sectionSeries) {
    const r = tree.root(s.categoryId);
    if (r) rootCount.set(r.id, (rootCount.get(r.id) ?? 0) + 1);
  }
  const roots = tree.roots(section.id).filter((c) => rootCount.get(c.id));
  const mainRoots = roots.filter((c) => !accessoryCategories.includes(c.slug));
  const accRoots = roots.filter((c) => accessoryCategories.includes(c.slug));
  // подкатегории (Трислоен / Двуслоен …) — само когато са малко и смислени (вратите имат по една на модел).
  // В Банята и на страницата на целия раздел: видовете санитария (Смесители, Душове …) — преглед В1.
  const subsOf = (c: Category) => tree.children(c.id).filter((x) => scope.some((s) => chain(s).includes(x.slug)));
  const subs = root ? subsOf(root) : show.subsOnSection ? roots.flatMap((r) => { const k = subsOf(r); return k.length >= 2 && k.length <= 20 ? k : []; }) : [];
  const showSubs = subs.length >= 2 && subs.length <= 20;
  const subCount = (slug: string) => scope.filter((s) => chain(s).includes(slug)).length;

  // броят до марката е за избраното с другите филтри; избраната марка остава в списъка и с 0
  const brands = facet(facetScope(scope, query, chain, "marka"), (s) => s.brand);
  const chosenBrand = query.marka && !brands.some(([b]) => brandSlug(b) === query.marka) ? scope.find((s) => s.brand && brandSlug(s.brand) === query.marka)?.brand : undefined;
  if (chosenBrand) brands.push([chosenBrand, 0]);
  const rooms = show.room ? facet(scope, (s) => roomsOf(s)) : [];
  const collections = show.collection ? facet(scope, (s) => s.collection).filter(([, n]) => n >= 2) : [];
  // Банята: покритие (групите) и вид плочка (само на страницата на плочките)
  const finishCounts = show.finish ? new Map(facet(facetScope(scope, query, chain, "pokritie"), (s) => finishOf(s))) : new Map();
  // избраното покритие остава в списъка и с 0, иначе полето показва „всички“, а филтърът е включен
  const finishes = FINISH_IDS.filter((f) => finishCounts.get(f) || f === query.pokritie);
  const showTileShape = !!show.tileShape && root?.id === TILE_CATEGORY;
  const activeFilters = !!(
    query.za.length || query.ton || query.marka || query.pomeshtenie || query.kolektsiya || query.tarsi || query.vid || query.pokritie || query.forma
  );

  const items = result.items;
  const promoAt = ["floors", "walls", "outdoor"].includes(section.id) && items.length >= 4 ? 4 : -1;
  const nextCount = Math.min(PAGE_SIZE, result.total - items.length);
  const room = placeholderImages.roomFloors[0];

  return (
    <>
      <JsonLd
        data={breadcrumbLd([
          { name: catalogText.breadcrumbHome, href: "/" },
          { name: section.label, href: section.href },
          ...(root ? [{ name: root.name, href: base }] : []),
        ])}
      />
      <div className="wrap pb-hero-top pt-hero-top">
        <Header />
      </div>
      <main id="main" className="m2-catalog-section">
        <section className="wrap mt-9 flex flex-wrap items-end justify-between gap-x-14 gap-y-5">
          <div className="flex flex-col gap-3.5">
            <nav aria-label="Път" className="flex flex-wrap items-center gap-2 text-small text-fg-secondary">
              <Link className="lnk font-normal" href="/">
                {catalogText.breadcrumbHome}
              </Link>
              <span aria-hidden="true">›</span>
              {root ? (
                <>
                  <Link className="lnk font-normal" href={section.href}>
                    {section.label}
                  </Link>
                  <span aria-hidden="true">›</span>
                  <span aria-current="page">{root.name}</span>
                </>
              ) : (
                <span aria-current="page">{section.label}</span>
              )}
            </nav>
            <h1 className="up text-page-title">{title}</h1>
          </div>
          <p className="up d1 max-w-measure-lg text-fg-secondary">{lead}</p>
        </section>

        <section className="wrap mt-10 flex flex-col gap-4.5">
          <nav aria-label={catalogText.groups.type} className="chip-row gap-2">
            <Link className="chip" href={section.href} aria-current={!root ? "page" : undefined}>
              {catalogText.all}
            </Link>
            {mainRoots.map((c) => (
              <Link key={c.id} className="chip" href={categoryHref(c)} aria-current={root?.id === c.id ? "page" : undefined}>
                {c.name}
              </Link>
            ))}
            {accRoots.length > 0 && (
              <>
                <span className="self-center px-2 text-small text-fg-secondary">{catalogText.accessories}:</span>
                {accRoots.map((c) => (
                  <Link key={c.id} className="chip" href={categoryHref(c)} aria-current={root?.id === c.id ? "page" : undefined}>
                    {c.name}
                  </Link>
                ))}
              </>
            )}
          </nav>
          {showSubs && (
            <>
              <nav aria-label={`${catalogText.groups.type}: ${root?.name ?? section.label}`} className={`chip-row gap-2 ${show.subsOnSection ? "max-sm:hidden" : ""}`}>
                <Link className="chip chip-sq" href={queryHref(base, query, { vid: undefined })} aria-current={!query.vid ? "true" : undefined}>
                  {catalogText.all}
                </Link>
                {subs.map((c) => (
                  <Link key={c.id} className="chip chip-sq" href={queryHref(base, query, { vid: c.slug })} aria-current={query.vid === c.slug ? "true" : undefined}>
                    {c.name}
                  </Link>
                ))}
              </nav>
              {show.subsOnSection && (
                // на телефон: падащ списък — 17 вида в един ред с плъзгане не се откриват (преглед В1)
                <form action={base} method="get" className="sm:hidden">
                  <HiddenQuery query={query} omit={["vid"]} />
                  <label className="flex flex-col gap-2 text-chip">
                    <span className="text-small text-fg-secondary">{catalogText.kind.label}</span>
                    <AutoSubmitSelect name="vid" defaultValue={query.vid ?? ""}>
                      <option value="">{catalogText.kind.any}</option>
                      {subs.map((c) => (
                        <option key={c.id} value={c.slug}>
                          {c.name} ({subCount(c.slug)})
                        </option>
                      ))}
                    </AutoSubmitSelect>
                  </label>
                  <noscript>
                    <button type="submit" className="chip mt-2">
                      {catalogText.apply}
                    </button>
                  </noscript>
                </form>
              )}
            </>
          )}

          <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 border-y border-line py-4">
            {/* max-w-full: на телефон чиповете се превъртат вътре, а не разширяват страницата */}
            <div className="flex min-w-0 max-w-full flex-wrap items-center gap-x-7 gap-y-2.5 max-sm:w-full">
              {show.flags && (
                <div role="group" aria-label={catalogText.groups.flags} className="chip-row gap-2 max-sm:w-full">
                  {FLAG_IDS.map((f) => {
                    const on = query.za.includes(f);
                    return (
                      <Link
                        key={f}
                        className="chip"
                        aria-current={on ? "true" : undefined}
                        href={queryHref(base, query, { za: on ? query.za.filter((x) => x !== f) : [...query.za, f] })}
                      >
                        {flagLabels[f]}
                      </Link>
                    );
                  })}
                </div>
              )}
              {show.tone && (
                <div role="group" aria-label={catalogText.groups.tone} className="chip-row items-center gap-2 max-sm:w-full">
                  {TONES.map((t) => (
                    <Link
                      key={t}
                      className="chip"
                      aria-current={query.ton === t ? "true" : undefined}
                      href={queryHref(base, query, { ton: query.ton === t ? undefined : t })}
                    >
                      <span aria-hidden="true" className={`tone-dot tone-${t}`} />
                      {toneLabels[t]}
                    </Link>
                  ))}
                </div>
              )}
              {showTileShape && (
                <div role="group" aria-label={catalogText.tileShape} className="chip-row gap-2 max-sm:w-full">
                  {TILE_SHAPES.map((t) => (
                    <Link
                      key={t}
                      className="chip"
                      aria-current={query.forma === t ? "true" : undefined}
                      href={queryHref(base, query, { forma: query.forma === t ? undefined : t })}
                    >
                      {tileShapeLabels[t]}
                    </Link>
                  ))}
                </div>
              )}
              {show.search && (
                <form action={base} method="get" role="search" className="flex flex-wrap items-center gap-2 max-sm:w-full max-sm:flex-nowrap">
                  <HiddenQuery query={query} omit={["tarsi"]} />
                  <label className="sr-only" htmlFor="tarsi">
                    {catalogText.search.label}
                  </label>
                  <input id="tarsi" name="tarsi" type="search" defaultValue={query.tarsi} placeholder={catalogText.search.placeholder} className="select w-72 max-sm:w-auto max-sm:min-w-0 max-sm:flex-1" />
                  <button type="submit" className="chip">
                    {catalogText.search.submit}
                  </button>
                </form>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-5">
              <p aria-live="polite" className="text-fg-secondary">
                {catalogText.count(result.total)}
              </p>
              <form action={base} method="get" className="flex flex-wrap items-center gap-3 max-sm:w-full max-sm:[&>label]:w-full max-sm:[&_select]:min-w-0 max-sm:[&_select]:flex-1">
                <HiddenQuery query={query} omit={["podredi", "marka", "pomeshtenie", "kolektsiya", "pokritie"]} />
                {(brands.length > 1 || query.marka) && (
                  <label className="inline-flex items-center gap-2.5 text-chip">
                    <span className="sr-only">{catalogText.brand.label}</span>
                    <AutoSubmitSelect name="marka" defaultValue={query.marka ?? ""}>
                      <option value="">{catalogText.brand.any}</option>
                      {brands.map(([b, n]) => (
                        <option key={b} value={brandSlug(b)}>
                          {b} ({n})
                        </option>
                      ))}
                    </AutoSubmitSelect>
                  </label>
                )}
                {rooms.length > 0 && (
                  <label className="inline-flex items-center gap-2.5 text-chip">
                    <span className="sr-only">{catalogText.room.label}</span>
                    <AutoSubmitSelect name="pomeshtenie" defaultValue={query.pomeshtenie ?? ""}>
                      <option value="">{catalogText.room.any}</option>
                      {ROOM_ORDER.filter((r) => rooms.some(([x]) => x === r)).map((r) => (
                        <option key={r} value={r}>
                          {roomLabels[r]}
                        </option>
                      ))}
                    </AutoSubmitSelect>
                  </label>
                )}
                {(finishes.length > 1 || query.pokritie) && (
                  <label className="inline-flex items-center gap-2.5 text-chip">
                    <span className="sr-only">{catalogText.finish.label}</span>
                    <AutoSubmitSelect name="pokritie" defaultValue={query.pokritie ?? ""}>
                      <option value="">{catalogText.finish.any}</option>
                      {finishes.map((f) => (
                        <option key={f} value={f}>
                          {finishLabels[f]} ({finishCounts.get(f) ?? 0})
                        </option>
                      ))}
                    </AutoSubmitSelect>
                  </label>
                )}
                {collections.length > 0 && (
                  <label className="inline-flex items-center gap-2.5 text-chip">
                    <span className="sr-only">{catalogText.collection.label}</span>
                    <AutoSubmitSelect name="kolektsiya" defaultValue={query.kolektsiya ?? ""}>
                      <option value="">{catalogText.collection.any}</option>
                      {collections.map(([c, n]) => (
                        <option key={c} value={collectionSlug(c)}>
                          {c} ({n})
                        </option>
                      ))}
                    </AutoSubmitSelect>
                  </label>
                )}
                <label className="inline-flex items-center gap-2.5 text-chip">
                  {catalogText.sort.label}
                  <AutoSubmitSelect name="podredi" defaultValue={query.podredi}>
                    {catalogText.sort.options.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </AutoSubmitSelect>
                </label>
                <noscript>
                  <button type="submit" className="chip">
                    {catalogText.apply}
                  </button>
                </noscript>
              </form>
            </div>
          </div>
        </section>

        <section className="wrap mt-10">
          {items.length > 0 ? (
            <div className="grid-catalog gap-x-6 gap-y-11 max-sm:gap-x-4 max-sm:gap-y-8">
              {items.map((s, i) => {
                const v = cardVariant(s, query.ton);
                return (
                  <Fragment key={s.id}>
                    {i === promoAt && (
                      <Link
                        href={catalogText.promo.href}
                        className="zoom relative col-span-2 flex min-h-promo-min items-end overflow-hidden rounded-card text-on-dark on-dark max-sm:col-span-full"
                      >
                        <Image src={room.src} alt={catalogText.promo.alt} fill sizes="(min-width: 700px) 50vw, 100vw" className="im object-cover object-promo" />
                        <span aria-hidden="true" className="promo-shade absolute inset-0" />
                        <span className="relative flex w-full flex-wrap items-end justify-between gap-4 p-7">
                          <span className="max-w-measure-xs text-promo">{catalogText.promo.text}</span>
                          <span className="btn btn-w">
                            <CubeIcon /> {catalogText.promo.cta}
                          </span>
                        </span>
                      </Link>
                    )}
                    <SeriesCard
                      series={s}
                      variant={v}
                      href={seriesHref(s, tree, query.ton ? v : undefined)}
                      unknownNote={result.shownPartial.has(s.id) ? catalogText.partialTag : result.shownUnknown.has(s.id) ? catalogText.unknownTag : undefined}
                      priority={i < 4}
                    />
                  </Fragment>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col items-center gap-4 rounded-hero bg-wine-soft px-6 py-18 text-center">
              <p className="text-panel">{catalogText.empty.title}</p>
              <p className="text-fg-secondary">{catalogText.empty.text}</p>
              {activeFilters && (
                <Link className="btn btn-p" href={base}>
                  {catalogText.empty.reset}
                </Link>
              )}
            </div>
          )}

          {(result.hasMore || result.unknown.length > 0 || result.partialCount > 0) && (
            <div className="mt-12 flex flex-col items-center gap-5 text-center">
              {result.hasMore && (
                <Link className="btn btn-o" href={queryHref(base, query, { stranitsa: query.stranitsa + 1, bezInfo: query.bezInfo })} scroll={false}>
                  {catalogText.more(nextCount)}
                </Link>
              )}
              {result.unknown.map((u) => (
                <p key={u.key} className="text-fg-secondary">
                  {catalogText.unknownNote(u.count, unknownLabels[u.key])}.{" "}
                  <Link className="lnk text-fg" href={queryHref(base, query, { bezInfo: u.key })}>
                    {catalogText.unknownShow} <ArrowIcon />
                  </Link>
                </p>
              ))}
              {result.partialCount > 0 && (
                <p className="text-fg-secondary">
                  {catalogText.partialNote(result.partialCount)}.{" "}
                  <Link className="lnk text-fg" href={queryHref(base, query, { bezInfo: "vse" })}>
                    {catalogText.unknownShow} <ArrowIcon />
                  </Link>
                </p>
              )}
            </div>
          )}
        </section>

        {section.id === "floors" && (
          <section className="wrap mt-24">
            <div className="flex flex-wrap items-center justify-between gap-x-12 gap-y-6 rounded-hero bg-wine-soft p-panel">
              <div className="flex max-w-measure-xl flex-col gap-2.5">
                <h2 className="text-band">{catalogText.helper.title}</h2>
                <p className="text-fg-secondary">{catalogText.helper.text}</p>
              </div>
              <Link className="btn btn-p" href={catalogText.helper.href}>
                {catalogText.helper.cta} <ArrowIcon />
              </Link>
            </div>
          </section>
        )}
      </main>
      <Footer />
    </>
  );
}

/** Скритите полета на GET формата: пазят останалите филтри */
function HiddenQuery({ query, omit }: { query: CatalogQuery; omit: string[] }) {
  const fields: [string, string | undefined][] = [
    ["vid", query.vid],
    ["za", query.za.length ? FLAG_IDS.filter((f) => query.za.includes(f)).join(",") : undefined],
    ["ton", query.ton],
    ["marka", query.marka],
    ["pomeshtenie", query.pomeshtenie],
    ["kolektsiya", query.kolektsiya],
    ["pokritie", query.pokritie],
    ["forma", query.forma],
    ["tarsi", query.tarsi],
    ["podredi", query.podredi === "rec" ? undefined : query.podredi],
  ];
  return fields
    .filter(([k, v]) => v && !omit.includes(k))
    .map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />);
}
