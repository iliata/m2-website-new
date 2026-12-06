import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { InteriorPage } from "@/components/retail/InteriorPage";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { ArrowIcon } from "@/components/icons";
import { Lines } from "@/components/pages/PageBits";
import { compareEmpty } from "@/content/pages";
import { RemoveCompareItem } from "@/components/catalog/CompareControls";
import { catalog } from "@/lib/catalog";
import { comparisonDetails, discoveryHref, discoveryKind, discoveryKinds, discoveryName, parseDiscovery } from "@/lib/catalog/discovery";
import { variantName } from "@/lib/catalog/query";
import { CategoryTree, seriesHref } from "@/lib/catalog/routes";
import { visualizerFloors } from "@/lib/catalog/visualizer";
import { studioSurface } from "@/lib/visualizer/studio-catalog";
import "@/styles/discovery.css";
import "@/styles/front.css";
import "@/styles/pages.css";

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

  const supported = new Set(kind === "floors" ? (await visualizerFloors()).map(({ variant }) => variant.id) : []);
  const details: Record<string, string | undefined | null>[] = items.map(({ series, variant }) => comparisonDetails(series, variant, kind));
  const rows = [...new Set(details.flatMap((item) => Object.keys(item)))].filter((label) => details.some((item) => item[label]));
  const differ = (label: string) => new Set(details.map((item) => item[label] ?? "")).size > 1;

  return <InteriorPage title="Сравнете продуктите" eyebrow={discoveryKinds[kind].label}>
    <nav className="discovery-comparison-nav" aria-label="Връщане към каталога">
      <Link href={back} className="m2-text-link">Към помощника</Link>
      <Link href={discoveryKinds[kind].href} className="m2-text-link">Още от този вид</Link>
    </nav>
    <p className="discovery-intro">{items.length === 1 ? "Добавете още един продукт от същия вид за сравнение." : "Оцветените редове показват различни или непълни данни. Цените са за мерната единица, посочена до сумата."}</p>
    <div className="discovery-table-scroll" tabIndex={0} role="region" aria-label="Сравнение на продуктите. Плъзнете настрани, ако не се виждат всички колони.">
      <table className="discovery-table">
        <thead><tr>
          <th scope="col">Показател</th>
          {items.map(({ series, variant }) => {
            const studio = studioSurface(variant, tree.root(series.categoryId)?.id ?? "", supported.has(variant.id));
            const name = variantName(series, variant);
            const rest = new URLSearchParams({ artikuli: ids.filter((id) => id !== variant.id).join(","), obratno: back });
            return <th scope="col" key={variant.id}>
              <Link href={seriesHref(series, tree, variant)} className="discovery-comparison-product">
                {variant.images[0] && <span><Image fill src={variant.images[0]} alt="" sizes="(max-width: 700px) 140px, 250px" /></span>}
                {discoveryName(series, variant, kind)}
              </Link>
              {studio && <Link className="discovery-try" href={`/vizualizator?material=${variant.id}#snimka`}>Пробвайте на снимка</Link>}
              <RemoveCompareItem id={variant.id} name={name} href={`/sravnenie?${rest}`} />
            </th>;
          })}
        </tr></thead>
        <tbody>
          {rows.map((label) => <tr key={label} data-different={differ(label) || undefined}>
            <th scope="row">{label}</th>
            {details.map((item, index) => <td key={items[index].variant.id}>{item[label] ?? "Няма данни"}</td>)}
          </tr>)}
        </tbody>
      </table>
    </div>
  </InteriorPage>;
}
