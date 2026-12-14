import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { ArrowIcon } from "@/components/icons";
import { JsonLd } from "@/components/seo/JsonLd";
import { categoryLead, sectionLead } from "@/content/catalog";
import type { SectionConfig } from "@/config/sections";
import { leadSentence } from "@/lib/catalog/description";
import { buildDefs, buildRows } from "@/lib/catalog/facets/build";
import { emptyState, run, slim } from "@/lib/catalog/facets/engine";
import { collectionView, countCollections, defaultShow, groupsApply } from "@/lib/catalog/facets/collections";
import { fileOf, filesOf } from "@/lib/catalog/facets/files";
import { collectionRules } from "@/lib/catalog/collection-rules";
import { sharedAttributes, type Collection } from "@/lib/catalog/collections";
import { COLLECTION_SEGMENT } from "@/lib/catalog/collection-paths";
import { priceOrAsk } from "@/lib/catalog/price";
import { collectionText } from "@/content/catalog";
import { filterText } from "@/content/filters";
import { FACET_KEYS, STATE_KEYS } from "@/lib/catalog/facets/keys";
import { productLayouts } from "@/lib/catalog/presentation";
import { BathGroups } from "@/components/catalog/BathGroups";
import { bathGroupOf } from "@/content/bath-groups";
import { categoryChain, categoryHref, isListed, subcategoryHref, type CategoryTree } from "@/lib/catalog/routes";
import type { Category, Series } from "@/lib/catalog/types";
import { breadcrumbLd } from "@/lib/seo";
import { CatalogBrowser } from "./browse/CatalogBrowser";
import { SectionStage } from "./SectionStage";
import "@/styles/catalog-lists.css";
import "@/styles/cards.css";
import "@/styles/sections.css";

/**
 * Преди React да оживее: ако адресът носи избор (филтър, подредба, страница), списъкът от готовата страница се
 * скрива с временен стил в <head>, за да не мигне нефилтриран. Каталогът в браузъра маха стила (CatalogBrowser).
 */
const waitScript = `(function(){try{var k=${JSON.stringify([...FACET_KEYS, ...STATE_KEYS, "bez-info"])},p=new URLSearchParams(location.search);for(var i=0;i<k.length;i++)if(p.has(k[i])){var s=document.createElement("style");s.id="cb-wait";s.textContent=".cb-shelf,.cb .material-pagination{visibility:hidden}";document.head.appendChild(s);break}}catch(e){}})()`;

/**
 * Страницата на раздел, категория или подкатегория. Готовата страница е една за всеки избор на филтри: носи първата
 * нефилтрирана страница на списъка, а изборът от адреса се прилага в браузъра върху статичния индекс (решение № 131).
 */
export function CatalogView({ section, root, sub, tree, scope: all, rootIds, collection }: {
  /** `rootIds`: категориите от първо ниво в раздела, в които има серии (CatalogSource.sectionRoots) */
  section: SectionConfig; root?: Category; tree: CategoryTree; scope: Series[]; rootIds: string[];
  /** подкатегория със своя страница (решение 64): заглавието, снимките и списъкът са нейните */
  sub?: Category;
  /** страница на колекция (DECISIONS.md № 139): списъкът на категорията, стеснен до моделите ѝ */
  collection?: Collection;
}) {
  const listBase = sub ? subcategoryHref(sub, tree) ?? (root ? categoryHref(root) : section.href) : root ? categoryHref(root) : section.href;
  const base = collection ? `${listBase}/${COLLECTION_SEGMENT}/${collection.key}` : listBase;
  const rootHref = root ? categoryHref(root) : section.href;
  const lead = (sub && categoryLead[sub.slug]) || (root && categoryLead[root.slug]) || (root?.description && leadSentence(root.description)) || sectionLead[section.id];
  const chainOf = categoryChain(tree);
  // разпродажбата и аксесоарите към облицовките не са в списъците (решение № 88)
  const listed = all.filter(isListed);
  const chains = new Map(listed.map((series) => [series.id, chainOf(series)]));
  const stageScope = sub ? listed.filter((series) => chains.get(series.id)?.includes(sub.slug)) : listed;
  // списъкът работи върху целите файлове на индекса: подкатегорията стеснява с постоянния си филтър
  const files = filesOf(stageScope, tree);
  const scope = sub ? listed.filter((series) => files.includes(fileOf(series, tree) ?? "")) : listed;
  const rootsWithProducts = new Set(rootIds);
  const roots = tree.roots(section.id).filter((node) => rootsWithProducts.has(node.id));
  const chainsWithProducts = new Set([...chains.values()].flat());
  const children = (sub ? tree.children(sub.id) : root ? tree.children(root.id) : roots.flatMap((item) => section.id === "doors" ? [] : tree.children(item.id))).filter((item) => chainsWithProducts.has(item.slug));
  const built = buildRows(scope, tree);
  // групите на колекциите (Баня) важат само в списъка на една категория; иначе редовете остават отделни продукти
  const leaf = sub ?? root;
  if (!leaf || !groupsApply(stageScope.map((series) => series.categoryId))) for (const row of built.rows) delete row.g;
  const defs = buildDefs(built.rows, built.labels, children);
  const fixed = sub || collection ? { ...(sub ? { vid: [sub.slug] } : {}), ...(collection ? { kolektsiya: [collection.key] } : {}) } : undefined;
  const result = run(built.rows, defs, emptyState(), { fixed, groupLayouts: true });
  const minModels = collectionRules.minModels;
  const byDefault = collection ? null : defaultShow(countCollections(built.rows, minModels, fixed));
  const labels = Object.fromEntries((defs.find((def) => def.key === "kolektsiya")?.options ?? []).map((option) => [option.v, option.l]));
  const byCollection = byDefault === "kolektsii"
    ? collectionView(built.rows, run(built.rows, defs, emptyState(), { fixed, pageSize: Infinity }).items, { base, labels, minModels, fixed, other: filterText.collection.other })
    : undefined;
  if (byCollection) for (const part of byCollection.groups) part.entries = part.entries.map((entry) => (entry.item ? { item: slim(entry.item) } : entry));
  // при подразбиращ се изглед по колекции готовата страница носи него, не и първата страница на плоския списък
  const initial = { ...result, hidden: undefined, items: byCollection ? [] : result.items.map((item) => slim(item)) };
  const allowScene = built.rows.some((row) => row.x.some((variant) => variant.sc));
  const layoutTitles = Object.fromEntries(Object.entries(productLayouts).map(([key, value]) => [key, value.title]));
  return <>
    <JsonLd data={breadcrumbLd([{ name: "Начало", href: "/" }, { name: section.label, href: section.href }, ...(root ? [{ name: root.name, href: rootHref }] : []), ...(sub ? [{ name: sub.name, href: subcategoryHref(sub, tree) ?? base }] : [])])} />
    <Header />
    <main id="main" className="wrap m2-inner-main material-catalog">
      <nav className="material-crumb" aria-label="Път"><Link href="/produkti" prefetch={false}>Каталог</Link><span aria-hidden="true">›</span>{root ? <Link href={section.href} prefetch={false}>{section.label}</Link> : <span aria-current="page">{section.label}</span>}{sub && root && <><span aria-hidden="true">›</span><Link href={rootHref} prefetch={false}>{root.name}</Link></>}{collection && <><span aria-hidden="true">›</span><Link href={listBase} prefetch={false}>{(sub ?? root)?.name}</Link><span aria-hidden="true">›</span><span aria-current="page">{collection.label}</span></>}</nav>
      {collection
        ? <CollectionHead collection={collection} listName={(sub ?? root)?.name ?? section.label} listHref={listBase} />
        : <SectionStage section={section} root={sub ?? root} tree={tree} scope={stageScope} lead={lead} />}
      {section.id === "bath" && !collection && <BathGroups tree={tree} withProducts={new Set([...chainsWithProducts, ...roots.map((item) => item.slug)])}
        current={sub ?? (root && bathGroupOf(root.slug) ? root : undefined)} parent={roots.find((item) => tree.children(item.id).length)} />}
      {roots.length > 1 && section.id !== "bath" && !collection && <nav className="material-categories" aria-label="Категории в раздела">
        <Link prefetch={false} aria-current={!root ? "page" : undefined} href={section.href}>Всички</Link>
        {roots.map((item) => <Link prefetch={false} key={item.id} aria-current={root?.id === item.id ? "page" : undefined} href={categoryHref(item)}>{item.name}</Link>)}
      </nav>}
      <script dangerouslySetInnerHTML={{ __html: waitScript }} />
      <CatalogBrowser base={base} files={files} defs={defs} initial={initial} fixed={fixed} allowScene={allowScene} layoutTitles={layoutTitles}
        collections={byDefault ? { byDefault, minModels, initial: byCollection } : undefined} />
      <div className="material-help">
        <Link prefetch={false} href="/pomoshtnik" className="m2-text-link">Помощ при избора по стая <ArrowIcon /></Link>
        <Link prefetch={false} href="/vizualizator#snimka" className="m2-text-link">Пробвайте материал в своята стая <ArrowIcon /></Link>
      </div>
    </main>
    <Footer />
  </>;
}

/** Началото на страница на колекция: име, производител, кратък текст само от данните и общото за всички модели */
function CollectionHead({ collection, listName, listHref }: { collection: Collection; listName: string; listHref: string }) {
  const prices = collection.members.flatMap((series) => (series.priceFrom?.currency === "EUR" ? [series.priceFrom] : []));
  const cheapest = prices.length ? prices.reduce((best, price) => (price.amount < best.amount ? price : best)) : null;
  const shared = sharedAttributes(collection.members, collectionText.skipShared).slice(0, 6);
  return <header className="col-head" data-collection-head={collection.key}>
    <p className="m2-kicker">{collectionText.kicker}{collection.brand && <> · {collection.brand}</>}</p>
    <h1>{collection.label}</h1>
    <p className="col-head-lead">{collectionText.lead(collection.members.length, collection.name, collection.brand, listName)}</p>
    <p className="col-head-price"><strong>{priceOrAsk(cheapest ? { ...cheapest, from: collection.members.length > 1 || undefined } : null)}</strong></p>
    {shared.length > 0 && <dl className="col-head-shared" aria-label={collectionText.sharedLabel}>
      {shared.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
    </dl>}
    <Link className="m2-text-link" href={listHref} prefetch={false}>{collectionText.back(listName)} <ArrowIcon /></Link>
  </header>;
}
