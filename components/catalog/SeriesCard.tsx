import Image from "next/image";
import Link from "next/link";
import { HeartButton } from "@/components/HeartButton";
import { CheckIcon } from "@/components/icons";
import { catalogText } from "@/content/catalog";
import { materialLabels } from "@/content/characteristics";
import { cardImages, hoverImage } from "@/lib/catalog/images";
import type { ProductLayout } from "@/lib/catalog/presentation";
import { productTypeOf } from "@/lib/catalog/product-type";
import { cardPrice, variantName } from "@/lib/catalog/query";
import { amountText, priceText, promoOf } from "@/lib/catalog/price";
import type { Series, Variant } from "@/lib/catalog/types";
import "@/styles/cards.css";

/** „5 цвята · Ламинат · 8 мм“ (решение 2). За вратите и банята — марката. shownType: видът, който картата вече показва. */
export function seriesMeta(s: Series, shownType?: string): string {
  const parts: string[] = [];
  const n = s.variants.length;
  if (n > 1)
    parts.push(
      catalogText.colors(
        n,
        s.sectionId === "doors"
          ? "finishes"
          : s.variants.some((v) => v.colorName)
            ? "colors"
            : "variants",
      ),
    );
  const material = s.characteristics.material;
  if (material?.confident && !["doors", "bath", "pro"].includes(s.sectionId))
    parts.push(materialLabels[material.value]);
  else if (s.brand) parts.push(s.brand);
  const thick = s.characteristics.thicknessMm;
  if (thick?.confident && thick.value.length)
    parts.push(
      `${thick.value.map((t) => String(t).replace(".", ",")).join(" / ")} мм`,
    );
  // видът на продукта вече стои над името: не го повтаряме
  return parts.filter((part) => part !== shownType).join(" · ");
}

/** Етикет върху снимката: само промоция (бордо). Наличност не се показва (решение 41). */
function tagOf(s: Series): { label: string; wine: boolean } | null {
  if (s.variants.some((x) => x.isPromo && promoOf(x)))
    return { label: catalogText.tags.promo, wine: true };
  return null;
}

/**
 * Картата от catalog.html: квадратна снимка (радиус 18), име, кратко описание, цена вдясно.
 * Видът на продукта („Декинг“, „Смесител“) е винаги над името. Води снимката на самия продукт; ако вариантът
 * няма такава, върху снимката стои видът на продукта; без снимка — видът на празно поле (lib/catalog/images.ts).
 */
export function SeriesCard({
  series,
  variant,
  href,
  unknownNote,
  reason,
  priority = false,
  layout,
}: {
  series: Series;
  variant: Variant;
  href: string;
  /** „Уточнете в шоурума“ — показан заради „покажете ги“ */
  unknownNote?: string;
  /** Помощникът: „защо е подходящ“ / какво не знаем */
  reason?: { text: string; sure: boolean };
  priority?: boolean;
  /** Подредбата на продукта (productLayout), ако извикващият я знае: помага, когато снимките нямат измерена роля */
  layout?: ProductLayout;
}) {
  const pictures = cardImages(variant, layout);
  const image = pictures.primary;
  const hover = hoverImage(pictures.secondary, 640);
  const type = productTypeOf(series);
  const tag = unknownNote
    ? { label: unknownNote, wine: false }
    : tagOf(series);
  // при истинска промоция на показания вариант: неговата цена и зачертаната редовна; иначе „от …“ за серията
  const promo = promoOf(variant);
  const price = promo ? priceText(promo.price) : cardPrice(series);
  const saved = {
    variantId: variant.id,
    name: series.name,
    colorName: variant.colorName,
    code: variant.code,
    href,
    image,
  };
  return (
    <div className="relative">
      <Link prefetch={false} href={href} className="zoom flex flex-col gap-3.5">
        <div
          className="card-photo relative aspect-square overflow-hidden rounded-card bg-surface"
          data-alt={hover ? "" : undefined}
          data-lead={pictures.lead}
          style={hover ? ({ "--alt": hover } as React.CSSProperties) : undefined}
        >
          {image ? (
            <Image
              src={image}
              alt={variant.imageAlts?.[image] ?? catalogText.photoAlt(type, variantName(series, variant, ", "), pictures.lead === "none" ? "unknown" : pictures.lead)}
              fill
              sizes="(min-width: 1352px) 320px, (min-width: 700px) 33vw, 50vw"
              className={`im ${pictures.lead === "product" && (layout === "gallery" || layout === "details" || layout === "doors") ? "object-contain" : "object-cover"}`}
              loading={priority ? "eager" : "lazy"}
            />
          ) : (
            <span className="card-empty">
              <strong>{type}</strong>
              {catalogText.noPhoto}
            </span>
          )}
          {image && pictures.lead !== "product" && <span className="card-type-pill">{type}</span>}
          {tag && (
            <span className={`tag ${tag.wine ? "tag-offer" : ""}`}>
              {tag.label}
            </span>
          )}
        </div>
        <div className="flex items-baseline justify-between gap-3 max-sm:flex-col max-sm:gap-1">
          <div className="min-w-0">
            <p className="m2-kicker card-type mb-1">
              <span>{type}</span>
            </p>
            <p className="card-name text-card font-medium">{series.name}</p>
            <p className="text-small text-fg-secondary">{seriesMeta(series, type)}</p>
            {reason && (
              <p
                className={`mt-1.5 flex gap-1.5 text-small ${reason.sure ? "text-fg" : "text-fg-secondary"}`}
              >
                {reason.sure && (
                  <CheckIcon className="mt-0.5 size-icon-xs flex-none text-wine" />
                )}
                {reason.text}
              </p>
            )}
          </div>
          <p
            className={`whitespace-nowrap ${price ? "" : "text-small text-fg-secondary"}`}
          >
            {price ?? catalogText.priceOnRequest}
            {promo && <> <del className="text-small text-fg-secondary"><span className="sr-only">{catalogText.oldPrice} </span>{amountText(promo.old)}</del></>}
          </p>
        </div>
      </Link>
      <HeartButton product={saved} />
    </div>
  );
}
