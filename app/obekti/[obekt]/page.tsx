import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SeriesCard } from "@/components/catalog/SeriesCard";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { RevealRoot } from "@/components/home/FrontMotion";
import { ArrowIcon } from "@/components/icons";
import { Lines, VisitBand } from "@/components/pages/PageBits";
import { JsonLd } from "@/components/seo/JsonLd";
import { catalogText } from "@/content/catalog";
import { segmentById, segments, segmentText as t } from "@/content/segments";
import { actions } from "@/content/site";
import { sections } from "@/config/sections";
import { catalog } from "@/lib/catalog";
import { productLayout } from "@/lib/catalog/presentation";
import { cardVariant, parseQuery, runQuery } from "@/lib/catalog/query";
import { categoryChain, categoryHref, CategoryTree, seriesHref } from "@/lib/catalog/routes";
import { segmentGroups } from "@/lib/catalog/segment-page";
import { breadcrumbLd } from "@/lib/seo";
import "@/styles/front.css";
import "@/styles/pages.css";

type Props = { params: Promise<{ obekt: string }> };

export const generateStaticParams = () => segments.map((s) => ({ obekt: s.id }));
export const dynamicParams = false;

/** Колко раздела с продукти се показват на страницата; останалите са във връзките „Какво има за този обект“ */
const SHOWN_GROUPS = 6;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const seg = segmentById((await params).obekt);
  if (!seg) return {};
  return {
    title: `${seg.title.join(" ")}: подове, стени, врати и баня — ${t.metaSuffix}`,
    description: seg.lead,
    alternates: { canonical: `/obekti/${seg.id}` },
  };
}

/**
 * Страницата на вида обект („По вид обект“, DECISIONS.md № 54): кратко въведение, категориите с продукти за този
 * обект и по няколко продукта от най-големите. Кой продукт е тук, решават правилата в data/segment-rules.json.
 */
export default async function SegmentPage({ params }: Props) {
  const seg = segmentById((await params).obekt);
  if (!seg) notFound();
  const [all, categories] = await Promise.all([catalog.listSeries(), catalog.categories()]);
  const tree = new CategoryTree(categories);
  const chainOf = categoryChain(tree);
  const query = { ...parseQuery({}), obekt: seg.id };
  const groups = segmentGroups(all, seg.id, tree, sections.map((s) => s.id));
  const total = groups.reduce((n, g) => n + g.total, 0);
  const shown = groups.slice(0, SHOWN_GROUPS).map((g, gi) => ({
    ...g,
    items: runQuery(g.series, query, chainOf, gi === 0 ? 8 : 4).items,
  }));
  const others = segments.filter((s) => s.id !== seg.id);
  const css = (i: number) => ({ "--i": i }) as React.CSSProperties;
  const href = (root: (typeof groups)[number]["root"]) => `${categoryHref(root)}?obekt=${seg.id}`;

  return (
    <>
      <JsonLd
        data={breadcrumbLd([
          { name: catalogText.breadcrumbHome, href: "/" },
          { name: t.indexTitle, href: t.indexHref },
          { name: seg.label, href: `/obekti/${seg.id}` },
        ])}
      />
      <Header />
      <main id="main" className="fx pg rm sg">
        <RevealRoot />
        <section className="wrap pg-hero rm-room" aria-labelledby="sg-title">
          <div className="pg-hero-copy">
            <nav aria-label="Път" className="rm-crumbs pg-enter">
              <Link prefetch={false} href={t.indexHref}>{t.indexTitle}</Link>
              <span aria-hidden="true">›</span>
              <span aria-current="page">{seg.label}</span>
            </nav>
            <Lines as="h1" id="sg-title" lines={seg.title} className="fx-title pg-title" />
            <p className="fx-text pg-enter" style={css(1)}>{seg.lead}</p>
            <p className="sg-basis pg-enter" style={css(2)}>{t.count(total)}. {t.basis}</p>
            <div className="pg-actions pg-enter" style={css(3)}>
              <Link prefetch={false} href={actions.showroom.href} className="fx-btn fx-btn-wine">{actions.showroom.label} <ArrowIcon /></Link>
              <Link prefetch={false} href={actions.inquiry.href} className="fx-btn hc-btn-line">{t.offer}</Link>
            </div>
          </div>
          <figure className="ab-photo pg-enter" style={css(1)}>
            <Image src={seg.photo.src} alt={seg.photo.alt} fill priority sizes="(max-width: 900px) 92vw, 46vw" quality={65} />
          </figure>
        </section>

        {groups.length > 0 && (
          <nav className="wrap rm-jump sg-jump" aria-label={t.categories}>
            {groups.map((g) => (
              <Link key={g.root.id} prefetch={false} href={href(g.root)}>
                {g.root.name} <span>{g.total.toLocaleString("bg-BG")}</span>
              </Link>
            ))}
          </nav>
        )}

        {shown.map((g, gi) => (
          <section key={g.root.id} className="wrap rm-group" aria-labelledby={`sg-${g.root.slug}`}>
            <div className="rm-group-head">
              <h2 id={`sg-${g.root.slug}`} className="rm-group-title" data-rv>{g.root.name}</h2>
              <Link prefetch={false} href={href(g.root)} className="fx-link" data-rv>{t.all(g.total)} <ArrowIcon /></Link>
            </div>
            <div className="grid-catalog gap-x-6 gap-y-11 max-sm:gap-x-4 max-sm:gap-y-8">
              {g.items.map((series, i) => {
                const v = cardVariant(series);
                return <SeriesCard key={series.id} series={series} variant={v} href={seriesHref(series, tree, v)} priority={gi === 0 && i < 4} layout={productLayout(series, tree)} />;
              })}
            </div>
          </section>
        ))}

        <section className="rm-others" aria-labelledby="sg-others">
          <div className="wrap fx-head">
            <h2 id="sg-others" className="rm-group-title" data-rv>{t.others}</h2>
            <Link prefetch={false} href={t.indexHref} className="fx-link" data-rv>{t.pickAll} <ArrowIcon /></Link>
          </div>
          <div className="fx-rail" data-rv="rise">
            {others.map((s) => (
              <Link key={s.id} prefetch={false} href={`/obekti/${s.id}`} className="fx-room rm-other">
                <span className="fx-room-photo"><Image src={s.photo.src} alt={s.photo.alt} fill sizes="(max-width: 760px) 56vw, 20vw" quality={65} /></span>
                <span className="fx-room-name">{s.label} <ArrowIcon /></span>
              </Link>
            ))}
          </div>
        </section>

        <VisitBand />
      </main>
      <Footer />
    </>
  );
}
