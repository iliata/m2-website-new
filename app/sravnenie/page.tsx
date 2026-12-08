import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { ArrowIcon } from "@/components/icons";
import { RevealRoot } from "@/components/home/FrontMotion";
import { ComparePin } from "@/components/discovery/ComparePin";
import { Lines, VisitBand } from "@/components/pages/PageBits";
import { comparePage as t } from "@/content/discovery";
import { compareEmpty } from "@/content/pages";
import { RemoveCompareItem } from "@/components/catalog/CompareControls";
import { catalog } from "@/lib/catalog";
import { comparisonDetails, discoveryHref, discoveryKind, discoveryKinds, discoveryName, parseDiscovery } from "@/lib/catalog/discovery";
import { variantName } from "@/lib/catalog/query";
import { CategoryTree, seriesHref } from "@/lib/catalog/routes";
import { isFloorReady } from "@/lib/catalog/visualizer";
import { studioSurface } from "@/lib/visualizer/studio-catalog";
import "@/styles/front.css";
import "@/styles/pages.css";
import "@/styles/discovery.css";

export const metadata: Metadata = {
  title: "Сравнение на продукти | М2 Флорингс",
  robots: { index: false, follow: true },
};

type Props = { searchParams: Promise<{ artikuli?: string | string[]; obratno?: string | string[] }> };

export default async function ComparePage({ searchParams }: Props) {
  const { artikuli, obratno } = await searchParams;
  const back = typeof obratno === "string" && obratno.startsWith("/pomoshtnik?")
    ? discoveryHref(parseDiscovery(Object.fromEntries(new URLSearchParams(obratno.slice("/pomoshtnik?".length)))))
    : "/pomoshtnik";
  const ids = typeof artikuli === "string" ? [...new Set(artikuli.split(",").filter((id) => /^[\w-]{1,60}$/u.test(id)))].slice(0, 3) : [];
  const [results, categories] = await Promise.all([Promise.all(ids.map((id) => catalog.getVariant(id))), catalog.categories()]);
  const tree = new CategoryTree(categories);
  const items = results.filter((item) => item !== null);
  const kind = items[0] && discoveryKind(items[0].series, tree);
  const comparable = kind && items.every(({ series }) => discoveryKind(series, tree) === kind);

  if (!comparable || !kind) return (
    <>
      <Header />
      <main id="main" className="fx pg">
        <section className="wrap nf" aria-labelledby="cmp-title">
          <p className="fx-label pg-enter">{compareEmpty.label}</p>
          <Lines as="h1" id="cmp-title" lines={compareEmpty.title} className="fx-title pg-title" />
          <p className="fx-text pg-enter" style={{ "--i": 2 } as React.CSSProperties}>{compareEmpty.text}</p>
          <div className="pg-actions pg-enter" style={{ "--i": 3 } as React.CSSProperties}>
            <Link prefetch={false} href={back} className="fx-btn fx-btn-wine">{compareEmpty.helper.label} <ArrowIcon /></Link>
            <Link prefetch={false} href={compareEmpty.catalog.href} className="fx-btn hc-btn-line">{compareEmpty.catalog.label}</Link>
          </div>
          <div className="cmp-ghost pg-enter" style={{ "--i": 4 } as React.CSSProperties} aria-hidden="true">
            {[0, 1, 2].map((i) => <span key={i}><i /><b /><b /><b /></span>)}
          </div>
        </section>
      </main>
      <Footer />
    </>
  );

  const supported = new Set(kind === "floors" ? items.filter(({ variant }) => isFloorReady(variant)).map(({ variant }) => variant.id) : []);
  const details: Record<string, string | undefined | null>[] = items.map(({ series, variant }) => comparisonDetails(series, variant, kind));
  const rows = [...new Set(details.flatMap((item) => Object.keys(item)))].filter((label) => details.some((item) => item[label]));
  const differ = (label: string) => new Set(details.map((item) => item[label] ?? "")).size > 1;
  const contain = (["basins", "showers", "toilets", "tubs"] as const).some((id) => id === kind);

  return (
    <>
      <Header />
      <main id="main" className="fx pg dv">
        <RevealRoot />
        <section className="wrap dv-hero" aria-labelledby="dv-title">
          <div className="dv-hero-copy">
            <p className="fx-label pg-enter">{discoveryKinds[kind].label}</p>
            <Lines as="h1" id="dv-title" lines={t.title} className="fx-title pg-title" />
          </div>
          <div className="dv-hero-side">
            <p className="fx-text pg-enter" style={{ "--i": 2 } as React.CSSProperties}>{items.length === 1 ? t.single : t.lead}</p>
            <nav className="pg-actions dv-actions pg-enter" style={{ "--i": 3 } as React.CSSProperties} aria-label={t.nav}>
              <Link href={back} className="fx-btn fx-btn-wine">{t.back} <ArrowIcon /></Link>
              <Link href={discoveryKinds[kind].href} className="fx-btn hc-btn-line">{t.more}</Link>
            </nav>
          </div>
        </section>

        <div className="wrap dv-compare" data-cols={items.length} data-contain={contain || undefined}>
          {items.length > 1 && <p className="dv-legend pg-enter" style={{ "--i": 4 } as React.CSSProperties}><span aria-hidden="true" />{t.legend}</p>}
          <ComparePin target="dv-table" label={discoveryKinds[kind].label} contain={contain}
            items={items.map(({ series, variant }) => ({ id: variant.id, name: discoveryName(series, variant, kind), image: variant.images[0] }))} />
          <div id="dv-table" className="dv-table-scroll pg-enter" style={{ "--i": 5 } as React.CSSProperties} tabIndex={0} role="region" aria-label={t.region}>
            <table className="dv-table">
              <thead><tr>
                <th scope="col"><span className="dv-th-label">{t.column}</span></th>
                {items.map(({ series, variant }, index) => {
                  const studio = studioSurface(variant, tree.root(series.categoryId)?.id ?? "", supported.has(variant.id));
                  const name = variantName(series, variant);
                  const rest = new URLSearchParams({ artikuli: ids.filter((id) => id !== variant.id).join(","), obratno: back });
                  return <th scope="col" key={variant.id}>
                    <Link href={seriesHref(series, tree, variant)} className="dv-product">
                      <span className="dv-product-photo">{variant.images[0] && <Image fill src={variant.images[0]} alt="" priority={index < 2} sizes="(max-width: 700px) 40vw, 30vw" />}</span>
                      <span className="dv-product-name">{discoveryName(series, variant, kind)}</span>
                    </Link>
                    <span className="dv-product-actions">
                      {studio && <Link className="discovery-try dv-try" href={`/vizualizator?material=${variant.id}#snimka`}>{t.tryPhoto} <ArrowIcon /></Link>}
                      <RemoveCompareItem id={variant.id} name={name} href={`/sravnenie?${rest}`} />
                    </span>
                  </th>;
                })}
              </tr></thead>
              <tbody>
                {rows.map((label) => <tr key={label} data-different={differ(label) || undefined} data-row={label === "Цена" ? "price" : undefined}>
                  <th scope="row">{label}</th>
                  {details.map((item, index) => <td key={items[index].variant.id} data-missing={item[label] ? undefined : ""}>{item[label] ?? t.missing}</td>)}
                </tr>)}
              </tbody>
            </table>
          </div>
        </div>

        <VisitBand variant="compare" />
      </main>
      <Footer />
    </>
  );
}
