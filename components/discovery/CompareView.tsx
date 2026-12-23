"use client";
/**
 * Сравнението: кои продукти се сравняват пише в адреса (`?artikuli=`), а данните им идват от статичния справочник по
 * вариант (lib/catalog/lookup-key.ts). Страницата е готова и не минава през сървъра при заявка (DECISIONS.md № 146).
 */
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { RemoveCompareItem } from "@/components/catalog/CompareControls";
import { ComparePin } from "@/components/discovery/ComparePin";
import { RevealRoot } from "@/components/home/FrontMotion";
import { ArrowIcon } from "@/components/icons";
import { comparePage as t } from "@/content/discovery";
import { compareEmpty, loadErrorPage } from "@/content/pages";
import { discoveryHref, discoveryKinds, parseDiscovery, type DiscoveryKind } from "@/lib/catalog/discovery-choice";
import { fetchVariants, VARIANT_ID, type LookupEntry } from "@/lib/catalog/lookup-key";

const step = (i: number) => ({ "--i": i }) as CSSProperties;
const FINDER = "/pomoshtnik?";
const isKind = (kind: string | undefined): kind is DiscoveryKind => !!kind && kind in discoveryKinds;

export function CompareLoading() {
  return (
    <main id="main" className="fx pg" aria-busy="true">
      <section className="wrap nf">
        <p className="fx-label">{compareEmpty.label}</p>
        <p className="fx-text">{t.loading}</p>
      </section>
    </main>
  );
}

export function CompareView({ title, emptyTitle, visit }: { title: ReactNode; emptyTitle: ReactNode; visit: ReactNode }) {
  const params = useSearchParams();
  const artikuli = params.get("artikuli") ?? "";
  const obratno = params.get("obratno") ?? "";
  const back = obratno.startsWith(FINDER) ? discoveryHref(parseDiscovery(Object.fromEntries(new URLSearchParams(obratno.slice(FINDER.length))))) : "/pomoshtnik";
  const ids = useMemo(() => [...new Set(artikuli.split(",").filter((id) => VARIANT_ID.test(id)))].slice(0, 3), [artikuli]);
  const [loaded, setLoaded] = useState<{ key: string; entries: Record<string, LookupEntry>; failed?: boolean }>({ key: "", entries: {} });

  useEffect(() => {
    if (!ids.length) return;
    const control = new AbortController();
    fetchVariants(ids, control.signal).then(
      (entries) => setLoaded({ key: artikuli, entries }),
      () => { if (!control.signal.aborted) setLoaded({ key: artikuli, entries: {}, failed: true }); },
    );
    return () => control.abort();
  }, [artikuli, ids]);

  if (ids.length > 0 && loaded.key !== artikuli) return <CompareLoading />;

  const items = ids.flatMap((id) => (loaded.entries[id] ? [{ id, ...loaded.entries[id] }] : []));
  const kind = items[0]?.k;
  const comparable = isKind(kind) && items.every((item) => item.k === kind);

  if (!comparable) return (
    <main id="main" className="fx pg">
      <section className="wrap nf" aria-labelledby="cmp-title">
        <p className="fx-label pg-enter">{compareEmpty.label}</p>
        {emptyTitle}
        <p className="fx-text pg-enter" style={step(2)}>{loaded.failed ? loadErrorPage.text : compareEmpty.text}</p>
        <div className="pg-actions pg-enter" style={step(3)}>
          <Link prefetch={false} href={back} className="fx-btn fx-btn-wine">{compareEmpty.helper.label} <ArrowIcon /></Link>
          <Link prefetch={false} href={compareEmpty.catalog.href} className="fx-btn hc-btn-line">{compareEmpty.catalog.label}</Link>
        </div>
        <div className="cmp-ghost pg-enter" style={step(4)} aria-hidden="true">
          {[0, 1, 2].map((i) => <span key={i}><i /><b /><b /><b /></span>)}
        </div>
      </section>
    </main>
  );

  const details = items.map((item) => item.t ?? {});
  const rows = [...new Set(details.flatMap((item) => Object.keys(item)))];
  const differ = (label: string) => new Set(details.map((item) => item[label] ?? "")).size > 1;
  const contain = (["basins", "showers", "toilets", "tubs"] as const).some((id) => id === kind);

  return (
    <main id="main" className="fx pg dv">
      <RevealRoot />
      <section className="wrap dv-hero" aria-labelledby="dv-title">
        <div className="dv-hero-copy">
          <p className="fx-label pg-enter">{discoveryKinds[kind].label}</p>
          {title}
        </div>
        <div className="dv-hero-side">
          <p className="fx-text pg-enter" style={step(2)}>{items.length === 1 ? t.single : t.lead}</p>
          <nav className="pg-actions dv-actions pg-enter" style={step(3)} aria-label={t.nav}>
            <Link prefetch={false} href={back} className="fx-btn fx-btn-wine">{t.back} <ArrowIcon /></Link>
            <Link prefetch={false} href={discoveryKinds[kind].href} className="fx-btn hc-btn-line">{t.more}</Link>
          </nav>
        </div>
      </section>

      <div className="wrap dv-compare" data-cols={items.length} data-contain={contain || undefined}>
        {items.length > 1 && <p className="dv-legend pg-enter" style={step(4)}><span aria-hidden="true" />{t.legend}</p>}
        <ComparePin target="dv-table" label={discoveryKinds[kind].label} contain={contain}
          items={items.map((item) => ({ id: item.id, name: item.d ?? item.n, image: item.i }))} />
        <div id="dv-table" className="dv-table-scroll pg-enter" style={step(5)} tabIndex={0} role="region" aria-label={t.region}>
          <table className="dv-table">
            <thead><tr>
              <th scope="col"><span className="dv-th-label">{t.column}</span></th>
              {items.map((item, index) => {
                const rest = new URLSearchParams({ artikuli: ids.filter((id) => id !== item.id).join(","), obratno: back });
                return <th scope="col" key={item.id}>
                  <Link prefetch={false} href={item.h} className="dv-product">
                    <span className="dv-product-photo">{item.i && <Image fill src={item.i} alt="" priority={index < 2} sizes="(max-width: 700px) 40vw, 30vw" />}</span>
                    <span className="dv-product-name">{item.d ?? item.n}</span>
                  </Link>
                  <span className="dv-product-actions">
                    {item.y && <Link prefetch={false} className="discovery-try dv-try" href={`/vizualizator?material=${item.id}#snimka`}>{t.tryPhoto} <ArrowIcon /></Link>}
                    <RemoveCompareItem id={item.id} name={item.n} href={`/sravnenie?${rest}`} />
                  </span>
                </th>;
              })}
            </tr></thead>
            <tbody>
              {rows.map((label) => <tr key={label} data-different={differ(label) || undefined} data-row={label === "Цена" ? "price" : undefined}>
                <th scope="row">{label}</th>
                {details.map((item, index) => <td key={items[index].id} data-missing={item[label] ? undefined : ""}>{item[label] ?? t.missing}</td>)}
              </tr>)}
            </tbody>
          </table>
        </div>
      </div>

      {visit}
    </main>
  );
}
