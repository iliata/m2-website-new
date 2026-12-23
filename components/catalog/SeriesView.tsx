/**
 * Страницата на серия по _start/product.html (Фаза 3, решения 7–10). Сървърен компонент: цветът и размерът са
 * връзки (?tsvyat=), формата за запитване е демо (изпращането е във Фаза 4).
 */
import { doorUi } from "@/content/door-configurator";
import Image from "next/image";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { HeartButton } from "@/components/HeartButton";
import { CompareButton, CompareTray } from "@/components/catalog/CompareControls";
import { SectionHead } from "@/components/home/SectionHead";
import { CheckIcon, CubeIcon, PinIcon } from "@/components/icons";
import { JsonLd } from "@/components/seo/JsonLd";
import type { SectionConfig } from "@/config/sections";
import { catalogText, seriesText, collectionText } from "@/content/catalog";
import { durabilityLabels, moistureLabels, roomLabels } from "@/content/characteristics";
import { site } from "@/content/site";
import { cleanDescription, leadSentence } from "@/lib/catalog/description";
import { discoveryHref, discoveryKind, kindsForRoom } from "@/lib/catalog/discovery";
import { orderedImages } from "@/lib/catalog/images";
import { productTypeOf } from "@/lib/catalog/product-type";
import { doorPortrait, presentationFacts, presentationFormat, productLayout, productLayouts, soldByArea } from "@/lib/catalog/presentation";
import { roomsOf } from "@/lib/catalog/rooms";
import { cardVariant, collectionSlug, money, toneOf, variantName } from "@/lib/catalog/query";
import { amountText, priceText, promoOf } from "@/lib/catalog/price";
import { doorCatalogText } from "@/content/door-catalog";
import { pricesAsOf, pricesAsOfText } from "@/lib/catalog/prices-version";
import type { Related } from "@/lib/catalog/related";
import { categoryHref, type CategoryTree, seriesHref } from "@/lib/catalog/routes";
import type { Category, Series, Variant } from "@/lib/catalog/types";
import { absoluteUrl, breadcrumbLd, productLd } from "@/lib/seo";
import { InquiryForm } from "./InquiryForm";
import { studioSurface } from "@/lib/visualizer/studio-catalog";
import { SeriesCard } from "./SeriesCard";
import { ProductSpecCard } from "./ProductSpecCard";
import { specGroupOf, specRows } from "@/lib/catalog/spec-card";
import "@/styles/cards.css";
import "@/styles/discovery.css";
import "@/styles/product-presentation.css";
import "@/styles/sections.css";

/** Отметките под цената — само сигурните, най-важните */
function checks(s: Series): string[] {
  const c = s.characteristics;
  const out: string[] = [];
  if (c.durability?.confident) out.push(durabilityLabels[c.durability.value]);
  if (c.moisture?.confident && c.moisture.value !== "none" && s.sectionId !== "outdoor") out.push(moistureLabels[c.moisture.value]);
  if (c.underfloorHeating?.confident && c.underfloorHeating.value) out.push("С подово отопление");
  if (c.rooms?.confident && c.rooms.value.length) out.push(c.rooms.value.slice(0, 4).map((r) => roomLabels[r]).join(", "));
  return out;
}

export function SeriesView({
  section,
  root,
  tree,
  series: s,
  variant: v,
  related,
  visualizerReady,
  inquiryLive,
  patternOpen,
  doorConfiguratorHref,
  doorCollection,
  collection,
  deliveryNote,
}: {
  /** редът за срока на доставка до запитването (lib/content: deliveryNote) */
  deliveryNote?: string;
  /** само за врата, чиято колекция е в данните на конфигуратора: адресът му с избраната колекция */
  doorConfiguratorHref?: string;
  /** вратите: конфигураторът, отворен на цялата колекция („Конфигурирай врата от TREND“; № 139) */
  doorCollection?: { name: string; href: string };
  /** продуктът е модел в колекция със своя страница (Баня; № 139): връзка към нея и другите модели */
  collection?: { label: string; href: string; total: number; others: Series[] };
  /** подът минава прага на визуализатора → бутон „Виж в моята стая“ (решение 4) */
  visualizerReady: boolean;
  inquiryLive: boolean;
  patternOpen?: boolean;
  section: SectionConfig;
  root: Category;
  tree: CategoryTree;
  series: Series;
  variant: Variant;
  /** подобните и вратите от същата колекция (lib/catalog/related.ts) */
  related: Related;
}) {
  const url = absoluteUrl(seriesHref(s, tree, v));
  const lead = v.lead ?? leadSentence(s.description);
  const description = cleanDescription(s.description);
  const layout = productLayout(s, tree);
  // Води снимката на самия продукт (мостра, изделие); сцените са след нея (lib/catalog/images.ts)
  const pictures = orderedImages(v.images.length ? v : cardVariant(s), layout);
  const images = pictures.map((picture) => picture.src);
  const main = images[0];
  const mainRole = pictures[0]?.role ?? "unknown";
  const extra = images.slice(1, 3);
  const type = productTypeOf(s);
  const portrait = doorPortrait(layout, main);
  const treatment = productLayouts[layout];
  const specGroup = specGroupOf(s, tree);
  const specs = specRows(specGroup, s, v);
  const quickFacts = presentationFacts(layout, s, v);
  const isDoor = layout === "doors";
  // вариантите се избират по име, не по снимка: вратите и сериите със собствено име на избора (дръжките от портала)
  const textPicker = isDoor || !!s.variantLabel;
  const contain = layout === "doors" || layout === "gallery" || layout === "details";

  // Цветове: по едно кръгче за всяко име на цвят; при избор се пази размерът, ако го има
  const colorNames = [...new Set(s.variants.map((x) => x.colorName).filter((x): x is string => !!x))];
  const pick = (want: (x: Variant) => boolean, prefer: (x: Variant) => boolean) => s.variants.find((x) => want(x) && prefer(x)) ?? s.variants.find(want);
  const formatOf = (item: Variant) => presentationFormat(layout, item);
  const format = formatOf(v);
  const colors = colorNames.map((name) => pick((x) => x.colorName === name, (x) => formatOf(x) === format)!);
  const formats = [...new Set(s.variants.map(formatOf).filter((x): x is string => !!x))].map(
    (label) => [label, pick((x) => formatOf(x) === label, (x) => x.colorName === v.colorName)!] as const,
  );
  const promo = promoOf(v);
  const ticks = checks(s);
  const { fromCollection, like, accessories } = related;
  const productName = variantName(s, v, " · ");
  // „Виж в моята стая“ само ако продуктът е във визуализатора (решение 4); стените и вратите идват във Фаза 4б
  const visualizer = studioSurface(v, root.id, visualizerReady);
  const compareKind = discoveryKind(s, tree);
  const suggestedRoom = compareKind
    ? roomsOf(s).find((room) => kindsForRoom(room).includes(compareKind))
    : undefined;
  const seeInRoomHref = `${seriesText.seeInRoomHref}?material=${encodeURIComponent(v.id)}#snimka`;
  const saved = { variantId: v.id, name: s.name, colorName: v.colorName, code: v.code, href: seriesHref(s, tree, v), image: main };

  return (
    <>
      <JsonLd data={productLd(s, v, url, lead)} />
      <JsonLd
        data={breadcrumbLd([
          { name: catalogText.breadcrumbHome, href: "/" },
          { name: section.label, href: section.href },
          { name: root.name, href: categoryHref(root) },
          ...(collection ? [{ name: collection.label, href: collection.href }] : []),
          { name: s.name, href: seriesHref(s, tree) },
        ])}
      />
      <div className="wrap pb-hero-top pt-hero-top">
        <Header />
      </div>
      <main id="main" className="wrap product-edition" data-product-layout={layout} data-sec={section.id}>
        <nav aria-label="Път" className="product-path">
          <Link prefetch={false} href="/">Начало</Link><span aria-hidden="true">/</span>
          <Link prefetch={false} href={section.href}>{section.label}</Link><span aria-hidden="true">/</span>
          <Link prefetch={false} href={categoryHref(root)}>{root.name}</Link>
          {collection && <><span aria-hidden="true">/</span><Link prefetch={false} href={collection.href} data-collection-link>{collectionText.crumb(collection.label)}</Link></>}
        </nav>
        <div className="product-images">
          <figure className={`product-main-image${portrait ? " product-main-focused" : ""}`}>
            {main ? (
              <Image
                src={main}
                alt={v.imageAlts?.[main] ?? catalogText.photoAlt(type, productName, mainRole)}
                fill
                preload
                // най-голямото нещо на първия екран: без това браузърът го тегли с нисък приоритет, след скриптовете
                fetchPriority="high"
                sizes={layout === "doors" ? "(min-width: 900px) 38vw, 92vw" : "(min-width: 900px) 58vw, 92vw"}
                style={portrait ? { objectPosition: `${portrait} center` } : undefined}
                className={contain ? "object-contain" : "object-cover"}
              />
            ) : (
              <span className="card-empty"><strong>{type}</strong>{seriesText.noPhoto}</span>
            )}
            {main && mainRole !== "product" && <span className="card-type-pill">{type}</span>}
            {main && <span className="pe-live" aria-hidden="true" />}
            {promo && <span className="m2-offer-mark">{catalogText.tags.promo}</span>}
          </figure>
          {(treatment.image || s.imageNote || (layout !== "gallery" && v.formatLabel)) && <div className="product-plate-note">{s.imageNote ? <span>{s.imageNote}</span> : treatment.image && <span>{treatment.image}</span>}{layout !== "gallery" && v.formatLabel && <span>{v.formatLabel}</span>}</div>}
          {portrait && main && <a className="m2-text-link" href={main}>Вижте целия интериор</a>}
          {layout === "boards" && visualizerReady && <Link prefetch={false} href={`/vizualizator/pretsizen-pod?staya=hol&pod=${encodeURIComponent(v.id)}`} className="m2-text-link"><CubeIcon /> Вижте настилката в примерна стая</Link>}
          {layout === "boards" && !visualizerReady && <Link prefetch={false} href="/vizualizator#snimka" className="m2-text-link"><CubeIcon /> Разгледайте примерните стаи</Link>}
          {layout === "tiles" && main && <details className="product-pattern" open={patternOpen || undefined}>
            <summary>Пробвайте повторение на шарката</summary>
            <div id="sharka" className="product-repeat" aria-hidden="true">
              {[0, 1, 2, 3].map((index) => <span key={index}><Image src={main} alt="" fill sizes="(min-width: 900px) 28vw, 45vw" /></span>)}
            </div>
            <p>Повторение на продуктовата снимка за ориентир. При полагане шарките и фугите може да се различават.</p>
            {visualizer && <Link prefetch={false} href={seeInRoomHref} className="m2-text-link">Пробвайте плочката на стена</Link>}
          </details>}
          {extra.length > 0 && (
            <div className="product-extra" aria-label="Допълнителни снимки">
              {extra.map((src, i) => (
                <a key={src} href={src} className="product-detail-image" aria-label={`Увеличете снимка ${i + 2} на ${productName}`}>
                  <Image src={src} alt="" fill sizes="(min-width: 900px) 27vw, 45vw" className={contain ? "object-contain" : "object-cover"} />
                </a>
              ))}
            </div>
          )}
          {layout === "boards" && main && <details className="product-pattern">
            <summary>Вижте текстурата отблизо</summary>
            <div className="product-zoom"><Image src={main} alt={`Увеличена текстура на ${productName}`} fill sizes="(min-width: 900px) 58vw, 92vw" /></div>
          </details>}
        </div>

        <div className="product-summary">
          <div className="flex flex-col gap-3">
            <p className="m2-kicker card-type"><span>{type}</span>{s.brand && <span>{s.brand}</span>}</p>
            <h1 className="text-product-title">{s.name}</h1>
            {lead && <p className="max-w-measure-md text-fg-secondary">{lead}</p>}
            {!!quickFacts.length && <dl className="product-quick-facts">
              {quickFacts.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
            </dl>}
            {v.price ? (
              <div className="mt-1.5 flex flex-col gap-1">
                <p className="flex flex-wrap items-baseline gap-x-3">
                  <span className="text-price">{v.price.from && `${catalogText.priceFromWord} `}{money(v.price.amount)} €</span>
                  <span className="text-chip text-fg-secondary">{seriesText.perUnit(v.price.unit)}</span>
                  {promo && (
                    <del className="text-chip text-fg-secondary">
                      <span className="sr-only">{catalogText.oldPrice} </span>{amountText(promo.old)}
                    </del>
                  )}
                </p>
                {v.secondaryPrice && (
                  <p className="text-chip text-fg-secondary">{priceText(v.secondaryPrice)}</p>
                )}
                {v.price.from && <p className="max-w-measure-md text-chip text-fg-secondary">{doorCatalogText.fromNote}</p>}
                {/* цените от стария сайт носят датата на последното опресняване; вратите Barański са от друг източник (№ 140) */}
                {!v.price.from && <p className="text-chip text-fg-secondary" data-prices-as-of={pricesAsOf}>{seriesText.pricesAsOf(pricesAsOfText)}</p>}
              </div>
            ) : (
              <p className="mt-1.5 text-lead" data-price-on-request>{catalogText.priceOnRequest}</p>
            )}
          </div>

          {(colors.length > 1 || formats.length > 1) && (
            <div className="flex flex-col gap-6 border-t border-line pt-6.5">
              {colors.length > 1 && !textPicker && (
                <div className="flex flex-col gap-3.5">
                  <p id="g-c">
                    <span className="font-medium">{treatment.options}</span> <span className="text-fg-secondary">{v.colorName}</span>
                  </p>
                  <div role="group" aria-labelledby="g-c" className="flex flex-wrap gap-4">
                    {colors.map((x) => (
                      <Link
                        key={x.id}
                        href={seriesHref(s, tree, x)}
                        prefetch={false}
                        scroll={false}
                        replace
                        className="sw sw-lg product-swatch relative"
                        aria-label={x.colorName ?? x.name}
                        aria-current={x.colorName === v.colorName ? "true" : undefined}
                        title={x.colorName ?? undefined}
                      >
                        {x.images[0] && <Image src={x.images[0]} alt="" fill sizes={layout === "boards" ? "82px" : "52px"} className={contain ? "object-contain" : "object-cover"} />}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
              {colors.length > 1 && textPicker && (
                <div className="flex flex-col gap-3">
                  <p id="g-c" className="font-medium">
                    {s.variantLabel ?? seriesText.finish}
                  </p>
                  <div role="group" aria-labelledby="g-c" className="flex flex-wrap gap-2">
                    {colors.map((x) => (
                      <Link prefetch={false} key={x.id} href={seriesHref(s, tree, x)} scroll={false} replace className="chip chip-sq" aria-current={x.id === v.id ? "true" : undefined}>
                        {x.colorName}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
              {formats.length > 1 && (
                <div className="flex flex-col gap-3">
                  <p id="g-f" className="font-medium">
                    {seriesText.format}
                  </p>
                  <div role="group" aria-labelledby="g-f" className="flex flex-wrap gap-2">
                    {formats.map(([label, x]) => (
                      <Link key={label} href={seriesHref(s, tree, x)} prefetch={false} scroll={false} replace className="chip chip-sq" aria-current={label === format ? "true" : undefined}>
                        {label}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {ticks.length > 0 && (
            <ul className="flex flex-wrap gap-x-5 gap-y-2 text-chip">
              {ticks.map((t) => (
                <li key={t} className="inline-flex items-center gap-2">
                  <CheckIcon className="size-icon-xs flex-none text-wine" />
                  {t}
                </li>
              ))}
            </ul>
          )}

          <div className="flex flex-col gap-2.5">
            <a className="btn btn-p w-full" href="#zapitvane" data-ask-price={v.price ? undefined : ""}>
              {v.price ? seriesText.inquiry : seriesText.askPrice}
            </a>
            {deliveryNote && <p className="text-small text-fg-secondary" data-delivery-note>{deliveryNote}</p>}
            {doorConfiguratorHref && (
              <Link className="btn btn-o w-full" href={doorConfiguratorHref} prefetch={false} data-door-entry>
                {doorUi.entry}
              </Link>
            )}
            {doorConfiguratorHref && <p className="text-small text-fg-secondary">{doorUi.entryNote}</p>}
            {doorCollection && <Link className="m2-text-link" href={doorCollection.href} prefetch={false} data-door-collection-entry>{doorUi.entryCollection(doorCollection.name)}</Link>}
            {visualizer && (
              <Link prefetch={false} className="btn btn-o w-full" href={seeInRoomHref}>
                <CubeIcon /> Пробвайте със своя снимка
              </Link>
            )}
            <HeartButton product={saved} variant="button" />
            {compareKind && <CompareButton kind={compareKind} id={v.id} name={productName} />}
            {compareKind && suggestedRoom && <Link prefetch={false} className="m2-text-link" href={discoveryHref({ room: suggestedRoom, kind: compareKind })}>Намерете сходни предложения</Link>}
          </div>

          <div className="product-showroom flex items-start gap-3.5">
            <PinIcon className="mt-0.5 size-icon flex-none text-wine" />
            <p className="text-chip">
              <span className="font-medium">{seriesText.showroom.title}</span> {seriesText.showroom.before(`${site.showroom.city}, ${site.showroom.address}`)}
              <a className="font-medium hover:text-wine" href={site.phone.href}>
                {site.phone.display}
              </a>
              {seriesText.showroom.after}
            </p>
          </div>
        </div>
      </main>

      <ProductSpecCard group={specGroup} rows={specs} />

      {description && (
        <section className="wrap mt-16">
          <details className="group border-y border-line py-5">
            <summary className="flex min-h-control cursor-pointer list-none items-center justify-between gap-4 text-tile">
              {seriesText.more}
              <span aria-hidden="true" className="arr transition-transform duration-(--m2-fast) group-open:rotate-45">
                +
              </span>
            </summary>
            <div className="prose-m2 mt-6" dangerouslySetInnerHTML={{ __html: description }} />
          </details>
        </section>
      )}

      <InquiryForm productName={productName} code={v.code} href={seriesHref(s, tree, v)} live={inquiryLive} pro={s.sectionId === "pro"} askArea={soldByArea(s, layout)} askPrice={!v.price} />

      {collection && collection.others.length > 0 && (
        <section className="wrap mt-26" data-collection-more>
          <SectionHead title={collectionText.moreTitle(collection.label)} link={{ label: collectionText.moreAll(collection.total), href: collection.href }} />
          <div className="grid-products gap-x-6 gap-y-10 max-sm:grid-cols-2 max-sm:gap-x-4">
            {collection.others.map((x) => (
              <SeriesCard key={x.id} series={x} variant={cardVariant(x)} href={seriesHref(x, tree)} layout={productLayout(x, tree)} />
            ))}
          </div>
        </section>
      )}

      {fromCollection.length > 0 && (
        <section className="wrap mt-26">
          <SectionHead title={seriesText.collection(s.collection!)} link={{ label: catalogText.all, href: `${categoryHref(root)}?kolektsiya=${collectionSlug(s.collection!)}` }} />
          <div className="grid-products gap-x-6 gap-y-10 max-sm:grid-cols-2 max-sm:gap-x-4">
            {fromCollection.map((x) => (
              <SeriesCard key={x.id} series={x} variant={cardVariant(x)} href={seriesHref(x, tree)} layout={productLayout(x, tree)} />
            ))}
          </div>
        </section>
      )}

      {accessories.length > 0 && (
        <section className="wrap mt-26">
          <SectionHead title={seriesText.accessories} link={accessories[0].unlisted ? undefined : { label: catalogText.all, href: categoryHref(tree.root(accessories[0].categoryId) ?? root) }} />
          <div className="grid-products gap-x-6 gap-y-10 max-sm:grid-cols-2 max-sm:gap-x-4">
            {accessories.map((x) => (
              <SeriesCard key={x.id} series={x} variant={cardVariant(x)} href={seriesHref(x, tree)} layout={productLayout(x, tree)} />
            ))}
          </div>
        </section>
      )}

      {like.length > 0 && (
        <section className="wrap mt-26">
          <SectionHead title={seriesText.similar[s.sectionId]} link={{ label: `${catalogText.all}: ${root.name}`, href: categoryHref(root) }} />
          <div className="grid-products gap-x-6 gap-y-10 max-sm:grid-cols-2 max-sm:gap-x-4">
            {like.map((x) => (
              <SeriesCard key={x.id} series={x} variant={cardVariant(x, toneOf(v))} href={seriesHref(x, tree)} layout={productLayout(x, tree)} />
            ))}
          </div>
        </section>
      )}
      <Footer />
      {compareKind && <CompareTray />}
    </>
  );
}
