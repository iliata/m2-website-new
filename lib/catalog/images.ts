/**
 * Коя снимка води на картата и на продуктовата страница. Правилото работи с всякакви данни:
 *  1. първата снимка с роля „продукт“ води; сцената е втора (при посочване на компютър, втора снимка на страницата);
 *  2. няма снимка на продукта → води първата снимка, а картата показва вида на продукта върху нея (`lead` ≠ "product");
 *  3. няма снимки → `lead: "none"`, картата показва вида на продукта на празно поле.
 *  0. избрана в панела главна снимка (Variant.primaryImage) води пред всичко; ролята ѝ пак решава дали картата
 *     показва вида на продукта върху нея.
 * Чисти функции; ролите идват от Variant.imageRoles (източникът или scripts/image-roles.ts).
 */
import type { ImageRole } from "./image-role";
import type { ProductLayout } from "./presentation";
import type { Variant } from "./types";

type Pictures = Pick<Variant, "images" | "imageRoles" | "primaryImage">;

/**
 * Ролята на снимка №index. Без измерена роля при санитария и детайли (первази, дръжки) първата снимка се приема
 * за продуктова: там производителите снимат изделието на бял фон. При настилки, плочки, панели и врати не
 * предполагаме нищо.
 */
export function imageRole(variant: Pictures, index: number, layout?: ProductLayout): ImageRole {
  const role = variant.imageRoles?.[index];
  if (role === "product" || role === "scene") return role;
  return index === 0 && (layout === "gallery" || layout === "details") ? "product" : "unknown";
}

export interface CardImages {
  /** Водещата снимка; undefined → няма снимки */
  primary?: string;
  /** Втората снимка (при посочване; на продуктовата страница след водещата) */
  secondary?: string;
  /** Какво показва водещата: "product" → ясно е какво се продава; иначе картата добавя вида върху снимката */
  lead: ImageRole | "none";
  /** Ролята на втората снимка (за описанието ѝ) */
  secondaryRole?: ImageRole;
}

/**
 * prefer "product" (по подразбиране): мострата води. prefer "scene" („Фотографии“ в каталога): сцената води,
 * мострата е втора.
 */
export function cardImages(variant: Pictures, layout?: ProductLayout, prefer: "product" | "scene" = "product"): CardImages {
  const images = variant.images.filter(Boolean);
  if (!images.length) return { lead: "none" };
  const roles = variant.images.map((_, index) => imageRole(variant, index, layout)).filter((_, index) => variant.images[index]);
  const product = roles.indexOf("product");
  const scene = roles.indexOf("scene");
  const other = (taken: number) => images.findIndex((_, index) => index !== taken);
  let first: number;
  let second: number;
  const chosen = variant.primaryImage ? images.indexOf(variant.primaryImage) : -1;
  if (chosen >= 0 && prefer === "product") {
    first = chosen;
    second = scene >= 0 && scene !== first ? scene : other(first);
  } else if (prefer === "scene") {
    first = scene >= 0 ? scene : product === 0 && images.length > 1 ? 1 : 0;
    second = product >= 0 && product !== first ? product : other(first);
  } else {
    first = product >= 0 ? product : 0;
    second = scene >= 0 && scene !== first ? scene : other(first);
  }
  return {
    primary: images[first],
    lead: roles[first],
    secondary: second >= 0 ? images[second] : undefined,
    secondaryRole: second >= 0 ? roles[second] : undefined,
  };
}

/** Снимките за продуктовата страница: водещата първа, сцената втора, останалите по реда от данните */
export function orderedImages(variant: Pictures, layout?: ProductLayout): { src: string; role: ImageRole }[] {
  const { primary, secondary } = cardImages(variant, layout);
  const role = (src: string) => imageRole(variant, variant.images.indexOf(src), layout);
  const lead = [primary, secondary].filter((src): src is string => !!src);
  return [...lead, ...variant.images.filter((src) => src && !lead.includes(src))].map((src) => ({ src, role: role(src) }));
}

/** Вариантът за картата: първият със снимка на продукта, иначе първият със снимка, иначе първият */
export function leadVariant<T extends Pictures>(variants: T[], layout?: ProductLayout): T | undefined {
  return (
    variants.find((variant) => variant.primaryImage && variant.images.includes(variant.primaryImage)) ??
    variants.find((variant) => cardImages(variant, layout).lead === "product") ??
    variants.find((variant) => variant.images.length) ??
    variants[0]
  );
}

/**
 * Адресът на втората снимка като CSS фон през оптимизатора на Next.js: браузърът я тегли едва при посочване
 * (на телефон никога), затова картата не зарежда две снимки. Ширината трябва да е от размерите на Next.js.
 */
export function hoverImage(src: string | undefined, width: 640 | 828 = 828): string | undefined {
  return src ? `url("/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=60")` : undefined;
}
