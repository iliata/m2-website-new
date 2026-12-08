/**
 * Страницата на серия по _start/product.html (Фаза 3, решения 7–10). Сървърен компонент: цветът и размерът са
 * връзки (?tsvyat=), формата за запитване е демо (изпращането е във Фаза 4).
 */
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
import { catalogText, seriesText } from "@/content/catalog";
import { durabilityLabels, materialLabels, moistureLabels, plankKindLabels, roomLabels, toneLabels, yesNo } from "@/content/characteristics";
import { site } from "@/content/site";
import { cleanDescription, leadSentence } from "@/lib/catalog/description";
import { discoveryHref, discoveryKind, kindsForRoom } from "@/lib/catalog/discovery";
import { orderedImages } from "@/lib/catalog/images";
import { productTypeOf } from "@/lib/catalog/product-type";
import { doorPortrait, humanMeasure, presentationFacts, presentationFormat, productLayout, productLayouts, shownCode, soldByArea } from "@/lib/catalog/presentation";
import { roomsOf } from "@/lib/catalog/rooms";
import { cardVariant, collectionSlug, money, priceText, toneOf, variantName } from "@/lib/catalog/query";
import { categoryHref, type CategoryTree, seriesHref } from "@/lib/catalog/routes";
import type { Category, Series, Variant } from "@/lib/catalog/types";
import { absoluteUrl, breadcrumbLd, productLd } from "@/lib/seo";
import { InquiryForm } from "./InquiryForm";
import { studioSurface } from "@/lib/visualizer/studio-catalog";
import { SeriesCard } from "./SeriesCard";
import "@/styles/cards.css";
import "@/styles/discovery.css";
import "@/styles/product-presentation.css";
import "@/styles/sections.css";

const n = (x: number) => String(x).replace(".", ",");

/** „Какво трябва да знаете“: само сигурните характеристики, с човешки имена (правило 2) */
function factRows(s: Series, v: Variant): [string, string][] {
  const c = s.characteristics;
  const rows: [string, string][] = [];
  const ok = <T,>(f: { confident: boolean; value: T } | undefined) => (f?.confident ? f.value : undefined);
  if (!["doors", "bath", "pro"].includes(s.sectionId)) {
    const material = ok(c.material);
    if (material) rows.push(["Материал", materialLabels[material]]);
    const kind = ok(v.plankKind) ?? ok(c.plankKind);
    if (kind) rows.push(["Вид", plankKindLabels[kind]]);
    if (v.format.widthMm && (v.format.lengthMm || v.format.lengthRangeMm)) {
      const len = v.format.lengthRangeMm ? `${n(v.format.lengthRangeMm[0])}–${n(v.format.lengthRangeMm[1])}` : n(v.format.lengthMm!);
      rows.push(["Размер", `${n(v.format.widthMm)} × ${len} мм`]);
    }
    const thick = v.format.thicknessMm?.length ? v.format.thicknessMm : ok(c.thicknessMm);
    if (thick?.length) rows.push(["Дебелина", `${thick.map(n).join(" / ")} мм`]);
    const dur = ok(c.durability);
    if (dur) rows.push(["Издръжливост", `${durabilityLabels[dur]}${c.durability?.note ? ` (${c.durability.note})` : ""}`]);
    // Скалата за влага е за помещения (до „За баня“): за настилка навън не значи нищо (преглед r4, №3)
    const moist = s.sectionId === "outdoor" ? undefined : ok(c.moisture);
    if (moist) rows.push(["Влага", moistureLabels[moist]]);
    const heat = ok(c.underfloorHeating);
    if (heat !== undefined) rows.push(["Подово отопление", heat ? yesNo.yes : yesNo.no]);
    const rooms = ok(c.rooms);
    if (rooms?.length) rows.push(["Помещения", rooms.map((r) => roomLabels[r]).join(", ")]);
    const tone = toneOf(v);
    if (tone) rows.push(["Цвят", toneLabels[tone]]);
  } else {
    // Врати, Баня, За професионалисти: старата таблица (решение 5). Мерките на български („2043 мм“).
    // Цветовете на вратите в данните са английски имена по групи на производителя („Цвят DRE CELL“: „white matt,
    // walnut…“). Не ги превеждаме наизуст (правило 3): показваме само колко са, мострите са в шоурума.
    const doorColors = new Set<string>();
    for (const [k, val] of Object.entries(s.attributes)) {
      if (k === "Производител" || k === "Колекция") continue;
      if (s.sectionId === "doors" && /^Цвят/u.test(k) && !/\p{Script=Cyrillic}/u.test(val)) {
        for (const name of val.split(",")) if (name.trim()) doorColors.add(name.trim().toLowerCase());
        continue;
      }
      // непознато име на поле на латиница — не знаем какво значи за човек, затова не го показваме
      if (/\p{Script=Latin}{2,}/u.test(k)) continue;
      rows.push([k.replace(/^Цвят$/, "Цветове"), humanMeasure(val)]);
    }
    if (doorColors.size > 1) rows.push(["Цветове", seriesText.doorColors(doorColors.size)]);
  }
  if (s.brand) rows.push(["Марка", s.brand]);
  if (s.collection) rows.push(["Колекция", s.collection]);
  const code = shownCode(v.code);
  if (code) rows.push(["Код", code]);
  return rows;
}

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

/** Подобните: същата категория; първо същият тон, после най-близката цена */
function similar(s: Series, v: Variant, pool: Series[], tree: CategoryTree): Series[] {
  const root = tree.root(s.categoryId)?.id;
  const tone = toneOf(v);
  const price = s.priceFrom?.amount;
  return pool
    .filter((x) => x.id !== s.id && tree.root(x.categoryId)?.id === root && x.variants.some((y) => y.images.length))
    .map((x) => ({
      x,
      score:
        (tone && x.variants.some((y) => toneOf(y) === tone) ? 0 : 1) * 1000 +
        (price && x.priceFrom ? Math.min(999, Math.abs(x.priceFrom.amount - price)) : 999),
    }))
    .sort((a, b) => a.score - b.score)
    .slice(0, 4)
    .map((e) => e.x);
}

export function SeriesView({
  section,
  root,
  tree,
  series: s,
  variant: v,
  sectionSeries,
  visualizerReady,
  inquiryLive,
  patternOpen,
}: {
  /** подът минава прага на визуализатора → бутон „Виж в моята стая“ (решение 4) */
  visualizerReady: boolean;
  inquiryLive: boolean;
  patternOpen?: boolean;
  section: SectionConfig;
  root: Category;
  tree: CategoryTree;
  series: Series;
  variant: Variant;
  sectionSeries: Series[];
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
  const quickFacts = presentationFacts(layout, s, v);
  const isDoor = layout === "doors";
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
  const tag = "Наличност при запитване";
  const facts = factRows(s, v).sort(([first], [second]) => Number(treatment.priority.test(second)) - Number(treatment.priority.test(first)));
  const ticks = checks(s);
  const fromCollection =
    isDoor && s.collection ? sectionSeries.filter((x) => x.id !== s.id && x.collection === s.collection).slice(0, 8) : [];
  const like = similar(s, v, sectionSeries, tree);
  const productName = variantName(s, v, " · ");
  // „Виж в моята стая“ само ако продуктът е във визуализатора (решение 4); стените и вратите идват във Фаза 4б
  const visualizer = studioSurface(v, root.id, visualizerReady);
  const compareKind = discoveryKind(s, tree);
  const suggestedRoom = compareKind
    ? roomsOf(s).find((room) => kindsForRoom(room).includes(compareKind))
    : undefined;
  const seeInRoomHref = `${seriesText.seeInRoomHref}?material=${encodeURIComponent(v.id)}#snimka`;
  const saved = { variantId: v.id, name: s.name, colorName: v.colorName, href: seriesHref(s, tree, v), image: main, price: v.price ? priceText(v.price) : undefined };

  return (
    <>
      <JsonLd data={productLd(s, v, url, lead)} />
      <JsonLd
        data={breadcrumbLd([
          { name: catalogText.breadcrumbHome, href: "/" },
          { name: section.label, href: section.href },
          { name: root.name, href: categoryHref(root) },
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
            {v.isPromo && <span className="m2-offer-mark">{catalogText.tags.promo}</span>}
          </figure>
          {(treatment.image || (layout !== "gallery" && v.formatLabel)) && <div className="product-plate-note">{treatment.image && <span>{treatment.image}</span>}{layout !== "gallery" && v.formatLabel && <span>{v.formatLabel}</span>}</div>}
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
            <p className="text-small text-fg-secondary">{tag}</p>
            {v.price ? (
              <div className="mt-1.5 flex flex-col gap-1">
                <p className="flex flex-wrap items-baseline gap-x-3">
                  <span className="text-price">{money(v.price.amount)} €</span>
                  <span className="text-chip text-fg-secondary">{seriesText.perUnit(v.price.unit)}</span>
                  {v.oldPrice && v.oldPrice.amount > v.price.amount && (
                    <span className="text-chip text-fg-secondary line-through">
                      {seriesText.oldPrice} {money(v.oldPrice.amount)} €
                    </span>
                  )}
                </p>
                {v.secondaryPrice && (
                  <p className="text-chip text-fg-secondary">{seriesText.pack(`${money(v.secondaryPrice.amount)} €`, v.secondaryPrice.unit)}</p>
                )}
              </div>
            ) : (
              <p className="mt-1.5 text-lead">{catalogText.priceOnRequest}</p>
            )}
          </div>

          {(colors.length > 1 || formats.length > 1) && (
            <div className="flex flex-col gap-6 border-t border-line pt-6.5">
              {colors.length > 1 && !isDoor && (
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
              {colors.length > 1 && isDoor && (
                <div className="flex flex-col gap-3">
                  <p id="g-c" className="font-medium">
                    {seriesText.finish}
                  </p>
                  <div role="group" aria-labelledby="g-c" className="flex flex-wrap gap-2">
                    {colors.map((x) => (
                      <Link key={x.id} href={seriesHref(s, tree, x)} scroll={false} replace className="chip chip-sq" aria-current={x.id === v.id ? "true" : undefined}>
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
            <a className="btn btn-p w-full" href="#zapitvane">
              {seriesText.inquiry}
            </a>
            {visualizer && (
              <Link className="btn btn-o w-full" href={seeInRoomHref}>
                <CubeIcon /> Пробвайте със своя снимка
              </Link>
            )}
            <HeartButton product={saved} variant="button" />
            {compareKind && <CompareButton kind={compareKind} id={v.id} name={productName} />}
            {compareKind && suggestedRoom && <Link className="m2-text-link" href={discoveryHref({ room: suggestedRoom, kind: compareKind })}>Намерете сходни предложения</Link>}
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

      {facts.length > 0 && (
        <section className="wrap mt-26 flex flex-wrap gap-x-16 gap-y-8">
          <h2 className="h2 flex-[1_1_var(--m2-basis-260)]">{treatment.facts}</h2>
          <dl className="grid flex-[2_1_var(--m2-basis-480)] grid-cols-[repeat(auto-fit,minmax(var(--m2-basis-260),1fr))] gap-x-10">
            {facts.map(([k, val]) => (
              <div key={k} className="flex justify-between gap-4 border-t border-line py-4">
                <dt className="text-fg-secondary">{k}</dt>
                <dd className="text-right">{val}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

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

      <InquiryForm productName={productName} code={v.code} href={seriesHref(s, tree, v)} live={inquiryLive} pro={s.sectionId === "pro"} askArea={soldByArea(s, layout)} />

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
