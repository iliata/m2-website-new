"use client";
/**
 * Картата на колекция в изгледа „По колекции“ (DECISIONS.md № 139): име и производител, брой модели (и колко от
 * тях минават филтрите), най-ниската цена и до три снимки на модели. Води към страницата на колекцията.
 */
import Link from "next/link";
import { getImageProps } from "next/image";
import { ArrowIcon } from "@/components/icons";
import { filterText } from "@/content/filters";
import type { CollectionCard as Card } from "@/lib/catalog/facets/collections";
import { priceOrAsk } from "@/lib/catalog/price";
import type { Price } from "@/lib/catalog/types";
import { rememberScroll } from "./store";

const t = filterText.collection;

function Shot({ src, sizes, eager, position }: { src: string; sizes: string; eager: boolean; position?: string }) {
  const { props } = getImageProps({ src, alt: "", fill: true, sizes, quality: 60, loading: eager ? "eager" : "lazy", style: position ? { objectPosition: `${position} center` } : undefined });
  // eslint-disable-next-line @next/next/no-img-element
  return <img {...props} alt="" />;
}

export function CollectionCard({ card, index }: { card: Card; index: number }) {
  const price: Price | null = card.price ? ({ amount: card.price[0], unit: card.price[1] || undefined, currency: "EUR", from: card.matched > 1 || undefined } as Price) : null;
  const drawn = card.preview.some((shot) => shot.src.startsWith("/img/door-drawings/"));
  return <article className="material-entry cb-col" data-layout={card.layout} data-collection={card.key}>
    <Link href={card.href} prefetch={false} onClick={rememberScroll} className="cb-col-photos" data-shots={card.preview.length} aria-label={t.photoAlt(card.name)}>
      {card.preview.length
        ? card.preview.map((shot, at) => <span key={shot.src}><Shot src={shot.src} sizes={at === 0 ? "(max-width: 700px) 60vw, 24vw" : "(max-width: 700px) 30vw, 12vw"} eager={index === 0 && at === 0} position={shot.pos} /></span>)
        : <span className="card-empty"><strong>{card.type}</strong></span>}
    </Link>
    <div className="material-entry-copy">
      <p className="m2-kicker card-type"><span>{card.type}</span>{card.brand && <span>{card.brand}</span>}</p>
      <h2><Link prefetch={false} href={card.href} onClick={rememberScroll}>{card.name}</Link></h2>
      <p className="cb-col-count" data-models={card.matched} data-models-total={card.total}>{t.models(card.matched, card.total, card.noun)}</p>
      <strong data-price={price?.amount}>{priceOrAsk(price)}</strong>
      {drawn && <p className="cb-col-note">{t.drawn}</p>}
      <div className="material-product-actions">
        <Link prefetch={false} className="material-product-link" href={card.href} onClick={rememberScroll}>{t.open} <ArrowIcon /></Link>
      </div>
    </div>
  </article>;
}
