import Image from "next/image";
import Link from "next/link";
import { HeartButton } from "@/components/HeartButton";
import { CheckIcon } from "@/components/icons";
import { catalogText } from "@/content/catalog";
import { materialLabels } from "@/content/characteristics";
import { cardPrice } from "@/lib/catalog/query";
import type { Series, Variant } from "@/lib/catalog/types";

/** „5 цвята · Ламинат · 8 мм“ (решение 2). За вратите и банята — марката. */
export function seriesMeta(s: Series): string {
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
  return parts.join(" · ");
}

/** Етикет върху снимката: промоция (бордо) или наличност. „На склад“ само ако старият сайт го казва (решение 8). */
function tagOf(s: Series, v: Variant): { label: string; wine: boolean } | null {
  if (s.variants.some((x) => x.isPromo))
    return { label: catalogText.tags.promo, wine: true };
  if (v.availability === "in_stock")
    return { label: catalogText.tags.inStock, wine: false };
  return null;
}

/** Картата от catalog.html: квадратна снимка (радиус 18), име, кратко описание, цена вдясно. */
export function SeriesCard({
  series,
  variant,
  href,
  unknownNote,
  reason,
  priority = false,
}: {
  series: Series;
  variant: Variant;
  href: string;
  /** „Уточнете в шоурума“ — показан заради „покажете ги“ */
  unknownNote?: string;
  /** Помощникът: „защо е подходящ“ / какво не знаем */
  reason?: { text: string; sure: boolean };
  priority?: boolean;
}) {
  const image = variant.images[0];
  const tag = unknownNote
    ? { label: unknownNote, wine: false }
    : tagOf(series, variant);
  const price = cardPrice(series);
  const saved = {
    variantId: variant.id,
    name: series.name,
    colorName: variant.colorName,
    href,
    image,
    price: price ?? undefined,
  };
  return (
    <div className="relative">
      <Link href={href} className="zoom flex flex-col gap-3.5">
        <div className="relative aspect-square overflow-hidden rounded-card bg-surface">
          {image ? (
            <Image
              src={image}
              alt={
                variant.colorName
                  ? `${series.name}, ${variant.colorName}`
                  : series.name
              }
              fill
              sizes="(min-width: 1352px) 320px, (min-width: 700px) 33vw, 50vw"
              className="im object-cover"
              priority={priority}
            />
          ) : (
            <span className="absolute inset-0 flex items-center justify-center p-6 text-center text-small text-fg-secondary">
              {catalogText.noPhoto}
            </span>
          )}
          {tag && (
            <span className={`tag ${tag.wine ? "bg-wine" : ""}`}>
              {tag.label}
            </span>
          )}
        </div>
        <div className="flex items-baseline justify-between gap-3 max-sm:flex-col max-sm:gap-1">
          <div className="min-w-0">
            <p className="text-card font-medium">{series.name}</p>
            <p className="text-small text-fg-secondary">{seriesMeta(series)}</p>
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
          </p>
        </div>
      </Link>
      <HeartButton product={saved} />
    </div>
  );
}
