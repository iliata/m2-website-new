"use client";
/**
 * Картата на серия в списъците (категории, търсене): същата разметка като досегашната карта на каталога, но от
 * реда на статичния индекс, за да се рисува еднакво на сървъра и в браузъра. Сърцето добавя продукта в „Моят проект“.
 */
import Link from "next/link";
import { getImageProps } from "next/image";
import { HeartButton } from "@/components/HeartButton";
import { ArrowIcon } from "@/components/icons";
import { catalogText } from "@/content/catalog";
import { toneLabels } from "@/content/characteristics";
import { filterText } from "@/content/filters";
import type { IndexRow, IndexVariant } from "@/lib/catalog/facets/types";
import { amountText, priceOrAsk } from "@/lib/catalog/price";
import type { Price, Tone } from "@/lib/catalog/types";
import { rememberScroll } from "./store";

const distinct = <T,>(values: T[]) => [...new Set(values)];
const priceOf = (variant: IndexVariant): Price | null =>
  variant.p ? ({ amount: variant.p[0], unit: variant.p[1] || undefined, currency: "EUR", ...(variant.pf ? { from: true } : {}) } as Price) : null;
const nameOf = (row: IndexRow, variant: IndexVariant) => {
  const color = variant.c?.trim();
  return !color || row.n.toLowerCase().endsWith(color.toLowerCase()) ? row.n : `${row.n} ${color}`;
};

function Photo({ src, sizes, quality, eager, position }: { src: string; sizes: string; quality: number; eager: boolean; position?: string }) {
  const { props } = getImageProps({ src, alt: "", fill: true, sizes, quality, loading: eager ? "eager" : "lazy", style: position ? { objectPosition: `${position} center` } : undefined });
  // eslint-disable-next-line @next/next/no-img-element
  return <img {...props} alt="" />;
}

export function MaterialCard({ row, lead, swatches: shown, scene, index }: { row: IndexRow; lead: number; swatches: number[]; scene: boolean; index: number }) {
  const variant = row.x[lead];
  const image = scene ? variant.sc ?? variant.im : variant.im;
  const role = scene ? variant.ls ?? variant.ld : variant.ld;
  const second = scene ? variant.hs ?? (variant.sc ? variant.im : variant.hv) : variant.hv;
  const hover = second && second !== image ? `url("/_next/image?url=${encodeURIComponent(second)}&w=828&q=60")` : undefined;
  const position = scene ? undefined : variant.pos;
  const href = variant.h ?? row.h;
  const wide = row.l === "boards" || row.l === "panels";
  const sizes = wide ? "(max-width: 700px) 92vw, (max-width: 1023px) 46vw, 36vw" : "(max-width: 700px) 44vw, (max-width: 1023px) 30vw, 19vw";
  const tone = variant.f?.ton?.[0] as Tone | undefined;
  const price = priceOf(variant);
  const promo = variant.op !== undefined && price ? Math.round((1 - price.amount / variant.op) * 100) : null;
  const count = row.vc ?? row.x.length;
  const swatches = shown.map((i) => row.x[i]);
  const name = nameOf(row, variant);
  const pattern = `${href}${href.includes("?") ? "&" : "?"}sharka=1#sharka`;
  return <article className="material-entry" data-layout={row.l} data-series={row.id}>
    <Link href={href} prefetch={false} onClick={rememberScroll} className={`material-photo${position ? " material-photo-focused" : ""}`}
      aria-label={catalogText.photoAlt(row.t, name, role === 2 ? "unknown" : role === 0 ? "product" : "unknown")}
      data-alt={hover ? "" : undefined} style={hover ? ({ "--alt": hover } as React.CSSProperties) : undefined}>
      {image ? <Photo src={image} sizes={sizes} quality={wide ? 60 : 75} eager={index === 0} position={position} /> : <span className="card-empty"><strong>{row.t}</strong>{catalogText.noPhoto}</span>}
      {!!image && role !== 0 && <span className="card-type-pill">{row.t}</span>}
      {promo !== null && <span className="material-offer">{catalogText.tags.promo}{promo > 0 ? ` −${promo}%` : ""}</span>}
    </Link>
    <HeartButton product={{ variantId: variant.id, name: row.n, colorName: variant.c ?? null, code: variant.code, href, image }} />
    <div className="material-entry-copy">
      <p className="m2-kicker card-type"><span>{row.t}</span>{row.b && <span>{row.b}</span>}</p>
      <h2><Link prefetch={false} href={href} onClick={rememberScroll}>{row.n}</Link></h2>
      {(variant.c || tone || variant.z) && <p>{distinct([variant.c, tone ? toneLabels[tone] : undefined, variant.z].filter(Boolean)).join(" · ")}</p>}
      <strong data-price={price?.amount}>{priceOrAsk(price)}{variant.op !== undefined && price && <> <del><span className="sr-only">{catalogText.oldPrice} </span>{amountText({ ...price, amount: variant.op, from: undefined } as Price)}</del></>}</strong>
      {count > 1 && <div className="material-swatches" aria-label={filterText.variants(count, row.vl)}>
        {swatches.map((option) => <Link prefetch={false} key={option.id} href={option.h ?? row.h} onClick={rememberScroll} aria-label={nameOf(row, option)} title={nameOf(row, option)}>
          <Photo src={(option.i0 ?? option.im)!} sizes={row.l === "boards" ? "62px" : "44px"} quality={75} eager={false} />
        </Link>)}
        <Link prefetch={false} className="material-more-variants" href={href} onClick={rememberScroll}>{filterText.variants(count, row.vl)}</Link>
      </div>}
      <div className="material-product-actions">
        <Link prefetch={false} className="material-product-link" href={href} onClick={rememberScroll}>{filterText.viewProduct} <ArrowIcon /></Link>
        {row.l === "tiles" && image && <Link prefetch={false} className="material-product-link" href={pattern} onClick={rememberScroll}>{filterText.viewPattern}</Link>}
      </div>
    </div>
  </article>;
}
