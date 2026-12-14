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
import { fileOf, filesOf } from "@/lib/catalog/facets/files";
import { FACET_KEYS, STATE_KEYS } from "@/lib/catalog/facets/keys";
import { productLayouts } from "@/lib/catalog/presentation";
import { BathGroups } from "@/components/catalog/BathGroups";
import { bathGroupOf } from "@/content/bath-groups";
import { categoryChain, categoryHref, isListed, subcategoryHref, type CategoryTree } from "@/lib/catalog/routes";
import type { Category, Series } from "@/lib/catalog/types";
import { breadcrumbLd } from "@/lib/seo";
import { CatalogBrowser } from "./browse/CatalogBrowser";
import { SectionStage } from "./SectionStage";
import "@/styles/material-catalog.css";
import "@/styles/cards.css";
import "@/styles/sections.css";
import "@/styles/browse.css";

/**
 * Преди React да оживее: ако адресът носи избор (филтър, подредба, страница), списъкът от готовата страница се
 * скрива с временен стил в <head>, за да не мигне нефилтриран. Каталогът в браузъра маха стила (CatalogBrowser).
 */
const waitScript = `(function(){try{var k=${JSON.stringify([...FACET_KEYS, ...STATE_KEYS, "bez-info"])},p=new URLSearchParams(location.search);for(var i=0;i<k.length;i++)if(p.has(k[i])){var s=document.createElement("style");s.id="cb-wait";s.textContent=".cb-shelf,.cb .material-pagination{visibility:hidden}";document.head.appendChild(s);break}}catch(e){}})()`;

/**
 * Страницата на раздел, категория или подкатегория. Готовата страница е една за всеки избор на филтри: носи първата
 * нефилтрирана страница на списъка, а изборът от адреса се прилага в браузъра върху статичния индекс (решение № 131).
 */
export function CatalogView({ section, root, sub, tree, scope: all, rootIds }: {
  /** `rootIds`: категориите от първо ниво в раздела, в които има серии (CatalogSource.sectionRoots) */
  section: SectionConfig; root?: Category; tree: CategoryTree; scope: Series[]; rootIds: string[];
  /** подкатегория със своя страница (решение 64): заглавието, снимките и списъкът са нейните */
  sub?: Category;
}) {
  const base = sub ? subcategoryHref(sub, tree) ?? (root ? categoryHref(root) : section.href) : root ? categoryHref(root) : section.href;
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
  const defs = buildDefs(built.rows, built.labels, children);
  const fixed = sub ? { vid: [sub.slug] } : undefined;
  const result = run(built.rows, defs, emptyState(), { fixed, groupLayouts: true });
  const initial = { ...result, hidden: undefined, items: result.items.map((item) => slim(item)) };
  const allowScene = built.rows.some((row) => row.x.some((variant) => variant.sc));
  const layoutTitles = Object.fromEntries(Object.entries(productLayouts).map(([key, value]) => [key, value.title]));
  return <>
    <JsonLd data={breadcrumbLd([{ name: "Начало", href: "/" }, { name: section.label, href: section.href }, ...(root ? [{ name: root.name, href: rootHref }] : []), ...(sub ? [{ name: sub.name, href: subcategoryHref(sub, tree) ?? base }] : [])])} />
    <Header />
    <main id="main" className="wrap m2-inner-main material-catalog">
      <nav className="material-crumb" aria-label="Път"><Link href="/produkti" prefetch={false}>Каталог</Link><span aria-hidden="true">›</span>{root ? <Link href={section.href} prefetch={false}>{section.label}</Link> : <span aria-current="page">{section.label}</span>}{sub && root && <><span aria-hidden="true">›</span><Link href={rootHref} prefetch={false}>{root.name}</Link></>}</nav>
      <SectionStage section={section} root={sub ?? root} tree={tree} scope={stageScope} lead={lead} />
      {section.id === "bath" && <BathGroups tree={tree} withProducts={new Set([...chainsWithProducts, ...roots.map((item) => item.slug)])}
        current={sub ?? (root && bathGroupOf(root.slug) ? root : undefined)} parent={roots.find((item) => tree.children(item.id).length)} />}
      {roots.length > 1 && section.id !== "bath" && <nav className="material-categories" aria-label="Категории в раздела">
        <Link prefetch={false} aria-current={!root ? "page" : undefined} href={section.href}>Всички</Link>
        {roots.map((item) => <Link prefetch={false} key={item.id} aria-current={root?.id === item.id ? "page" : undefined} href={categoryHref(item)}>{item.name}</Link>)}
      </nav>}
      <script dangerouslySetInnerHTML={{ __html: waitScript }} />
      <CatalogBrowser base={base} files={files} defs={defs} initial={initial} fixed={fixed} allowScene={allowScene} layoutTitles={layoutTitles} />
      <div className="material-help">
        <Link prefetch={false} href="/pomoshtnik" className="m2-text-link">Помощ при избора по стая <ArrowIcon /></Link>
        <Link prefetch={false} href="/vizualizator#snimka" className="m2-text-link">Пробвайте материал в своята стая <ArrowIcon /></Link>
      </div>
    </main>
    <Footer />
  </>;
}
