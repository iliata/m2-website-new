import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { InteriorPage } from "@/components/retail/InteriorPage";
import { ProductEdit } from "@/components/retail/ProductEdit";
import { sections } from "@/config/sections";
import { promoKitsLink } from "@/content/catalog";
import { catalog } from "@/lib/catalog";
import { OFFERS_PAGE_SIZE } from "@/lib/catalog/page-paths";
import { offerPicks } from "@/lib/catalog/retail";
import { CategoryTree } from "@/lib/catalog/routes";

type Props = {
  params: Promise<{ oferta: string }>;
  searchParams: Promise<{ razdel?: string; stranitsa?: string }>;
};
const options: Record<string, string> = { promotsii: "Промоции", razprodazhba: "Разпродажба" };
const size = OFFERS_PAGE_SIZE;

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { oferta } = await params;
  if (!options[oferta]) notFound();
  const query = await searchParams;
  return { title: `${options[oferta]} | М2 Флорингс`, alternates: { canonical: `/kategorii/${oferta}` },
    ...(query.razdel || query.stranitsa ? { robots: { index: false, follow: true } } : {}) };
}

export default async function OffersPage({ params, searchParams }: Props) {
  const { oferta } = await params;
  if (!options[oferta]) notFound();
  const query = await searchParams;
  const section = sections.find(({ href }) => href === `/${query.razdel}`);
  const [series, categories] = await Promise.all([catalog.listSeries({ promo: true }), catalog.categories()]);
  const picks = offerPicks(series, section?.id, oferta === "razprodazhba");
  const count = Math.max(1, Math.ceil(picks.length / size));
  const page = Math.min(count, Math.max(1, Number.parseInt(query.stranitsa ?? "1", 10) || 1));
  const base = `/kategorii/${oferta}`;
  function href(nextPage: number, slug?: string) {
    const qs = new URLSearchParams();
    if (slug) qs.set("razdel", slug);
    if (nextPage !== 1) qs.set("stranitsa", String(nextPage));
    return qs.size ? `${base}?${qs}` : base;
  }
  return <InteriorPage title={options[oferta]} eyebrow="Каталог">
    <nav className="m2-filter-list" aria-label="Раздели">
      <Link prefetch={false} href={href(1)} aria-current={section ? undefined : "page"}>Всички</Link>
      {sections.filter(({ id }) => id !== "pro").map((item) => <Link prefetch={false} key={item.id} href={href(1, item.href.slice(1))} aria-current={section?.id === item.id ? "page" : undefined}>{item.label}</Link>)}
    </nav>
    {oferta === "promotsii" && (!section || section.id === "bath") && <p>{promoKitsLink.text} <Link prefetch={false} className="m2-text-link" href={promoKitsLink.href}>{promoKitsLink.label}</Link></p>}
    {picks.length > 0
      ? <ProductEdit picks={picks.slice((page - 1) * size, page * size)} tree={new CategoryTree(categories)} />
      : <p>Няма предложения в този раздел. <Link prefetch={false} className="m2-text-link" href={base}>Вижте всички предложения</Link></p>}
    {count > 1 && <nav className="m2-filter-list items-center" aria-label="Страници">
      {page > 1 && <Link prefetch={false} href={href(page - 1, section?.href.slice(1))}>Предишна</Link>}
      <span>Страница {page} от {count}</span>
      {page < count && <Link prefetch={false} href={href(page + 1, section?.href.slice(1))}>Следваща</Link>}
    </nav>}
    <Link prefetch={false} className="m2-text-link" href={oferta === "promotsii" ? "/kategorii/razprodazhba" : "/kategorii/promotsii"}>{oferta === "promotsii" ? "Към разпродажбата" : "Към промоциите"}</Link>
  </InteriorPage>;
}
