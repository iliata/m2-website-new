import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { EditorialImage } from "@/components/retail/EditorialImage";
import { ArrowIcon } from "@/components/icons";
import { JsonLd } from "@/components/seo/JsonLd";
import { categoryLead, catalogText, finishLabels, sectionLead, tileShapeLabels } from "@/content/catalog";
import { roomLabels, toneLabels } from "@/content/characteristics";
import { segments, segmentText } from "@/content/segments";
import type { SectionConfig } from "@/config/sections";
import { appearance } from "@/lib/catalog/appearance";
import { FINISH_IDS, finishOf, TILE_SHAPES } from "@/lib/catalog/bath";
import { leadSentence } from "@/lib/catalog/description";
import { discoveryKind, discoverySize } from "@/lib/catalog/discovery";
import { cardImages, hoverImage, leadVariant } from "@/lib/catalog/images";
import { productTypeOf } from "@/lib/catalog/product-type";
import { doorPortrait, presentationFacts, productLayout, productLayouts, type ProductLayout } from "@/lib/catalog/presentation";
import { brandSlug, catalogVariants, collectionSlug, queryHref, runQuery, TONES, toneOf, variantName, type CatalogQuery } from "@/lib/catalog/query";
import { amountText, priceOrAsk, promoOf, promoPercent } from "@/lib/catalog/price";
import { roomsOf } from "@/lib/catalog/rooms";
import { BathGroups } from "@/components/catalog/BathGroups";
import { bathGroupOf } from "@/content/bath-groups";
import { categoryChain, categoryHref, isListed, seriesHref, subcategoryHref, type CategoryTree } from "@/lib/catalog/routes";
import type { Category, Series, Tone } from "@/lib/catalog/types";
import { breadcrumbLd } from "@/lib/seo";
import { CatalogFilters, type Facet } from "./CatalogFilters";
import { SectionStage } from "./SectionStage";
import "@/styles/material-catalog.css";
import "@/styles/cards.css";
import "@/styles/sections.css";

// 12 се дели на 2, 3 и 4: при 2, 3 и 4 колони пълната страница няма самотна карта на последния ред (преглед r4, №2)
const resultsPerPage = 12;
const distinct = <T,>(values: T[]) => [...new Set(values)];
/** „ −20%“ към етикета „Промоция“, само когато в данните има и старата цена */
const promoOff = (v: Series["variants"][number]) => {
  const off = promoPercent(v);
  return off ? ` −${off}%` : "";
};

export function CatalogView({ section, root, sub, tree, scope: all, rootIds, query }: {
  /** `rootIds`: категориите от първо ниво в раздела, в които има серии (CatalogSource.sectionRoots) */
  section: SectionConfig; root?: Category; tree: CategoryTree; scope: Series[]; rootIds: string[]; query: CatalogQuery;
  /** подкатегория със своя страница (решение 64): заглавието и снимките са нейните, филтрите са на категорията */
  sub?: Category;
}) {
  const base = root ? categoryHref(root) : section.href;
  const lead = (sub && categoryLead[sub.slug]) || (root && categoryLead[root.slug]) || (root?.description && leadSentence(root.description)) || sectionLead[section.id];
  const chainOf = categoryChain(tree);
  // разпродажбата и аксесоарите към облицовките не са в списъците (решение № 88)
  const scope = all.filter(isListed);
  const chains = new Map(scope.map((series) => [series.id, chainOf(series)]));
  const stageScope = sub ? scope.filter((series) => chains.get(series.id)?.includes(sub.slug)) : scope;
  const result = runQuery(scope, query, (item) => chains.get(item.id) ?? [], resultsPerPage);
  const rootsWithProducts = new Set(rootIds);
  const roots = tree.roots(section.id).filter((node) => rootsWithProducts.has(node.id));
  const chainsWithProducts = new Set([...chains.values()].flat());
  const children = (root ? tree.children(root.id) : roots.flatMap((item) => section.id === "doors" ? [] : tree.children(item.id))).filter((item) => chainsWithProducts.has(item.slug));
  const brands = distinct(scope.flatMap(({ brand }) => brand ? [brand] : [])).sort((a, b) => a.localeCompare(b, "bg"));
  const collections = section.id === "doors" ? distinct(scope.flatMap(({ collection }) => collection ? [collection] : [])).sort((a, b) => a.localeCompare(b, "bg")) : [];
  const rooms = distinct(scope.flatMap(roomsOf));
  const finishes = new Set(scope.map(finishOf));
  const obekti = new Set(scope.flatMap((series) => series.segments ?? []));
  const tones = new Set<Tone>();
  for (const series of scope) for (const variant of series.variants) {
    const tone = toneOf(variant) ?? appearance(series, variant).tone;
    if (tone) tones.add(tone);
  }
  const facets: Facet[] = [
    { key: "vid", label: "Вид продукт", options: children.map((item) => ({ value: item.slug, label: item.name })) },
    { key: "pomeshtenie", label: "Стая", options: rooms.map((value) => ({ value, label: roomLabels[value] })) },
    { key: "obekt", label: segmentText.facet, options: segments.filter((g) => obekti.has(g.id)).map((g) => ({ value: g.id, label: g.label })) },
    { key: "marka", label: "Марка", options: brands.map((label) => ({ value: brandSlug(label), label })) },
    { key: "kolektsiya", label: "Колекция", options: collections.map((label) => ({ value: collectionSlug(label), label })) },
    { key: "pokritie", label: "Покритие", options: FINISH_IDS.filter((id) => finishes.has(id)).map((value) => ({ value, label: finishLabels[value] })) },
    { key: "forma", label: "Размер на плочката", options: root?.id === "cat-106" ? TILE_SHAPES.map((value) => ({ value, label: tileShapeLabels[value] })) : [] },
  ];
  const totalPages = Math.ceil(result.total / resultsPerPage);
  const pageHref = (page: number) => queryHref(base, query, { stranitsa: page, bezInfo: query.bezInfo }) + "#mostri";
  const allowLook = ["floors", "walls", "outdoor"].includes(section.id) || (!root && section.id === "bath") || root?.id === "cat-106";
  const groups: { layout: ProductLayout; items: { series: Series; index: number }[] }[] = [];
  result.items.forEach((series, index) => {
    const layout = productLayout(series, tree);
    const group = query.podredi === "rec" ? groups.find((entry) => entry.layout === layout) : groups.at(-1);
    if (group?.layout === layout) group.items.push({ series, index });
    else groups.push({ layout, items: [{ series, index }] });
  });
  return <>
    <JsonLd data={breadcrumbLd([{ name: "Начало", href: "/" }, { name: section.label, href: section.href }, ...(root ? [{ name: root.name, href: base }] : []), ...(sub ? [{ name: sub.name, href: subcategoryHref(sub, tree) ?? base }] : [])])} />
    <Header />
    <main id="main" className="wrap m2-inner-main material-catalog">
      <nav className="material-crumb" aria-label="Път"><Link href="/produkti" prefetch={false}>Каталог</Link><span aria-hidden="true">›</span>{root ? <Link href={section.href} prefetch={false}>{section.label}</Link> : <span aria-current="page">{section.label}</span>}{sub && root && <><span aria-hidden="true">›</span><Link href={base} prefetch={false}>{root.name}</Link></>}</nav>
      <SectionStage section={section} root={sub ?? root} tree={tree} scope={stageScope} lead={lead} />
      {section.id === "bath" && <BathGroups tree={tree} withProducts={new Set([...chainsWithProducts, ...roots.map((item) => item.slug)])}
        current={sub ?? (root && bathGroupOf(root.slug) ? root : undefined)} parent={roots.find((item) => tree.children(item.id).length)} />}
      <CatalogFilters base={base} query={query} total={result.total} facets={facets.filter(({ options }) => options.length)}
        tones={TONES.filter((tone) => tones.has(tone) || query.ton === tone)} allowLook={allowLook}
        showUsage={section.id === "floors"}
        areaFirst={["floors", "walls", "outdoor"].includes(section.id) || root?.id === "cat-106"} />
      {roots.length > 1 && section.id !== "bath" && <nav className="material-categories" aria-label="Категории в раздела">
        <Link prefetch={false} aria-current={!root ? "page" : undefined} href={section.href}>Всички</Link>
        {roots.map((item) => <Link prefetch={false} key={item.id} aria-current={root?.id === item.id ? "page" : undefined} href={categoryHref(item)}>{item.name}</Link>)}
      </nav>}
      <section id="mostri" className="material-shelf" aria-label="Серии в каталога">
        {groups.map(({ layout, items }, group) => <div className="material-set" key={`${layout}-${group}`}>
          {groups.length > 1 && query.podredi === "rec" && <h2 className="material-set-title">{productLayouts[layout].title}</h2>}
          <div className="material-grid" data-layout={layout}>
          {items.map(({ series, index }) => {
          const variants = catalogVariants(series, query);
          // Води снимката на самия продукт (мострата); сцената е при посочване. „Фотографии“ обръща реда.
          const variant = leadVariant(variants, layout) ?? series.variants[0];
          const pictures = cardImages(variant, layout, query.snimki ? "scene" : "product");
          const image = pictures.primary;
          const position = doorPortrait(layout, query.snimki ? undefined : image);
          // Втората снимка се зарежда едва при посочване (CSS фон). При вратите само ако е сцена (не чертеж).
          const hover = layout !== "doors" || pictures.secondaryRole === "scene" ? hoverImage(pictures.secondary) : undefined;
          const type = productTypeOf(series);
          const unclear = !!image && pictures.lead !== "product";
          const href = seriesHref(series, tree, variant);
          const kind = discoveryKind(series, tree);
          const size = (kind ? discoverySize(series, variant, kind) : undefined)
            ?? presentationFacts(layout, series, variant).find(([name]) => /размер|широч|дълж/iu.test(name))?.[1];
          const tone = toneOf(variant) ?? appearance(series, variant).tone;
          const swatches = variants.filter((item) => item.images[0]).slice(0, 2);
          const sizes = layout === "boards" || layout === "panels"
            ? "(max-width: 700px) 92vw, 46vw"
            : "(max-width: 700px) 44vw, (max-width: 1024px) 30vw, 23vw";
          return <article className="material-entry" data-layout={layout} key={series.id}>
            <Link href={href} prefetch={false} className={`material-photo${position ? " material-photo-focused" : ""}`} aria-label={catalogText.photoAlt(type, variantName(series, variant), pictures.lead === "none" ? "unknown" : pictures.lead)} data-alt={hover ? "" : undefined} data-lead={pictures.lead} style={hover ? { "--alt": hover } as React.CSSProperties : undefined}>
              {image ? <EditorialImage src={image} alt="" sizes={sizes} quality={layout === "boards" || layout === "panels" ? 60 : 75} style={position ? { objectPosition: `${position} center` } : undefined} loading={index === 0 ? "eager" : "lazy"} /> : <span className="card-empty"><strong>{type}</strong>{catalogText.noPhoto}</span>}
              {unclear && <span className="card-type-pill">{type}</span>}
              {promoOf(variant) && <span className="material-offer">{catalogText.tags.promo}{promoOff(variant)}</span>}
            </Link>
            <div className="material-entry-copy">
              <p className="m2-kicker card-type"><span>{type}</span>{series.brand && <span>{series.brand}</span>}</p>
              <h2><Link prefetch={false} href={href}>{series.name}</Link></h2>
              {(variant.colorName || tone || size) && <p>{distinct([variant.colorName, tone ? toneLabels[tone] : undefined, size].filter(Boolean)).join(" · ")}</p>}
              <strong>{priceOrAsk(variant.price)}{promoOf(variant) && <> <del><span className="sr-only">{catalogText.oldPrice} </span>{amountText(variant.oldPrice!)}</del></>}</strong>
              {series.variants.length > 1 && <div className="material-swatches" aria-label={`${series.variants.length} варианта`}>
                {swatches.map((option) => <Link prefetch={false} key={option.id} href={seriesHref(series, tree, option)} aria-label={variantName(series, option)} title={variantName(series, option)}>
                  <EditorialImage src={option.images[0]} alt="" sizes={layout === "boards" ? "62px" : "44px"} />
                </Link>)}
                <Link prefetch={false} className="material-more-variants" href={href}>{series.variants.length} варианта</Link>
              </div>}
              <div className="material-product-actions">
                <Link prefetch={false} className="material-product-link" href={href}>Вижте продукта <ArrowIcon /></Link>
                {layout === "tiles" && image && <Link prefetch={false} className="material-product-link" href={`${href}${href.includes("?") ? "&" : "?"}sharka=1#sharka`}>Вижте шарката</Link>}
              </div>
            </div>
          </article>;
          })}
          </div>
        </div>)}
        {result.items.length === 0 && <div className="material-empty"><h2>Няма серии с тези филтри</h2><p>Махнете един от избраните филтри или вижте целия раздел.</p><Link className="btn btn-p" href={base}>Изчистете филтрите</Link></div>}
      </section>
      {totalPages > 1 && <nav className="material-pagination" aria-label="Страници на каталога">
        {result.page > 1 && <Link prefetch={false} href={pageHref(result.page - 1)}>← Предишна</Link>}
        <span>Страница {result.page} от {totalPages}</span>
        {result.hasMore && <Link prefetch={false} href={pageHref(result.page + 1)}>Следваща →</Link>}
      </nav>}
      <div className="material-help">
        <Link prefetch={false} href="/pomoshtnik" className="m2-text-link">Помощ при избора по стая <ArrowIcon /></Link>
        <Link prefetch={false} href="/vizualizator#snimka" className="m2-text-link">Пробвайте материал в своята стая <ArrowIcon /></Link>
      </div>
    </main>
    <Footer />
  </>;
}
