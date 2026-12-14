import type { Metadata } from "next";
import { DOOR_CONFIGURATOR_PATH } from "@/content/door-configurator";
import { doorConfiguratorOpen, loadDoorDataset } from "@/lib/doors/source";
import { doorConfiguratorQuery, matchDoorProduct } from "@/lib/doors/catalog-match";
import { doorModelOfVariant, isGeneratedHandleVariant } from "@/lib/doors/catalog-products";
import { notFound, permanentRedirect } from "next/navigation";
import { SeriesView } from "@/components/catalog/SeriesView";
import { site } from "@/content/site";
import { catalog } from "@/lib/catalog";
import { leadSentence } from "@/lib/catalog/description";
import { CategoryTree, sectionBySlug, seriesHref, subcategoryHref } from "@/lib/catalog/routes";
import { variantName } from "@/lib/catalog/query";
import { relatedSeries } from "@/lib/catalog/related-source";
import { isFloorReady } from "@/lib/catalog/visualizer";
import { inquiryLive } from "@/lib/inquiry";

type Props = {
  params: Promise<{ section: string; category: string; series: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function load(p: { section: string; category: string; series: string }, tsvyat?: string) {
  const section = sectionBySlug(p.section);
  if (!section) return null;
  const series = await catalog.getSeries(p.series);
  if (!series || series.sectionId !== section.id) return null;
  const tree = new CategoryTree(await catalog.categories());
  const root = tree.root(series.categoryId);
  if (!root) return null;
  const variant = series.variants.find((v) => v.slug === tsvyat) ?? series.variants[0];
  return { section, series, tree, root, variant, wrongCategory: root.slug !== p.category };
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/**
 * Подкатегория със своя страница (решение 64): /banya/sanitaren-fayans/toaletni-chinii. Същият каталог като
 * категорията с филтъра ?vid=, но със свой адрес, заглавие и каноничен адрес. Сериите нямат такива адреси.
 */
async function loadSubcategory(p: { section: string; category: string; series: string }) {
  const section = sectionBySlug(p.section);
  if (!section) return null;
  const tree = new CategoryTree(await catalog.categories());
  const sub = tree.bySlugIn(p.series);
  const root = sub?.parentId ? tree.get(sub.parentId) : undefined;
  if (!sub || !root || root.slug !== p.category || root.sectionId !== section.id || !subcategoryHref(sub, tree)) return null;
  return { section, tree, root, sub, href: subcategoryHref(sub, tree)! };
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const sub = await loadSubcategory(await params);
  if (sub) {
    // при нужда: страниците на сериите не зареждат съдържанието от панела
    const { seoOverride } = await import("@/lib/content");
    const seo = await seoOverride(sub.href);
    return {
      title: seo.title ?? `${sub.sub.name} — ${sub.root.name} | ${site.name}`,
      description: seo.description ?? `${sub.sub.name}: ${sub.root.name.toLowerCase()} в шоурума на ${site.name} в София.`,
      alternates: { canonical: sub.href },
    };
  }
  const found = await load(await params, one((await searchParams).tsvyat));
  if (!found) return {};
  const { series: s, variant: v, root, tree } = found;
  const name = variantName(s, v);
  return {
    // заглавието и описанието от панела (полета на сайта) имат предимство пред автоматичните
    title: s.seo?.title ?? `${name} — ${root.name} | ${site.name}`,
    description: s.seo?.description ?? v.lead ?? leadSentence(s.description) ?? `${name}: ${root.name.toLowerCase()} в шоурума на ${site.name} в София.`,
    // каноничният адрес е серията (решение 1)
    alternates: { canonical: seriesHref(s, tree) },
    openGraph: v.images[0] ? { images: [{ url: v.images[0] }] } : undefined,
  };
}

export default async function SeriesPage({ params, searchParams }: Props) {
  const p = await params;
  const query = await searchParams;
  const sub = await loadSubcategory(p);
  if (sub) {
    const { CatalogView } = await import("@/components/catalog/CatalogView");
    const [scope, rootIds] = await Promise.all([
      catalog.listSeries({ sectionId: sub.section.id, categoryId: sub.root.id, withSubcategories: true }),
      catalog.sectionRoots(sub.section.id),
    ]);
    return <CatalogView section={sub.section} root={sub.root} sub={sub.sub} tree={sub.tree} scope={scope} rootIds={rootIds} />;
  }
  const tsvyat = one(query.tsvyat);
  const found = await load(p, tsvyat);
  if (!found) notFound();
  const { section, series, tree, root, variant } = found;
  if (found.wrongCategory) permanentRedirect(seriesHref(series, tree, variant));
  const related = await relatedSeries(series, variant, tree);
  // вратите, чиято колекция е в данните на конфигуратора, получават бутон „Конфигурирай вратата“
  const doors = section.id === "doors" ? await loadDoorDataset() : null;
  // модел от набора на конфигуратора (решение № 125): бутонът отваря точно него; дръжките нямат бутон
  const doorModel = doorModelOfVariant(variant.id);
  const ownModel = doors && doorModel && doors.params.model.some((m) => m.id === doorModel) ? `m=${encodeURIComponent(doorModel)}` : null;
  const doorQuery = !doors || !doorConfiguratorOpen(doors) || isGeneratedHandleVariant(variant.id) ? null : ownModel ?? doorConfiguratorQuery(matchDoorProduct(doors, { slug: series.slug, name: series.name, brand: series.brand, collection: series.collection, variantNames: series.variants.map((v) => v.name) }));
  // зарежда се тук, а не в началото на файла: съдържанието от панела е само за сървъра, а помощниците на тази
  // страница се ползват и от тестове (lib/catalog/agent-index-http.test.ts)
  // вратите: конфигураторът на цялата колекция, когато серията е колекция от набора му (№ 139)
  const doorCol = doors && doorQuery ? doors.collections.find((c) => c.catalogSeries === series.slug) : undefined;
  // Баня: колекцията, в която продуктът е модел, и до осем други модела от нея (№ 139)
  const { loadCollections } = await import("@/lib/catalog/collection-pages");
  const cols = section.id === "bath" ? await loadCollections() : null;
  const col = cols?.bySeries.get(series.id);
  const colHref = col && cols ? cols.hrefOf.get(col) : undefined;
  const { deliveryNote } = await import("@/lib/content");
  return (
    <SeriesView
      section={section}
      root={root}
      tree={tree}
      series={series}
      variant={variant}
      related={related}
      visualizerReady={isFloorReady(variant)}
      inquiryLive={inquiryLive()}
      deliveryNote={await deliveryNote()}
      patternOpen={one(query.sharka) === "1"}
      doorConfiguratorHref={doorQuery ? `${DOOR_CONFIGURATOR_PATH}?${doorQuery}` : undefined}
      doorCollection={doorCol ? { name: doorCol.label, href: `${DOOR_CONFIGURATOR_PATH}?kol=${encodeURIComponent(doorCol.id)}` } : undefined}
      collection={col && colHref ? { label: col.label, href: colHref, total: col.members.length, others: col.members.filter((x) => x.id !== series.id).slice(0, 8) } : undefined}
    />
  );
}
