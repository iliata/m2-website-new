/**
 * SEO (решение 13, Фаза 3): BreadcrumbList, Product + Offer, LocalBusiness на шоурума.
 * Offer: цена в EUR, наличност InStoreOnly (по поръчка → BackOrder), без бутон за купуване;
 * при „цена при запитване“ — без Offer (решение на собственика).
 */
import { site } from "@/content/site";
import type { Series, Variant } from "@/lib/catalog/types";
import { variantName } from "@/lib/catalog/query";

export const absoluteUrl = (path: string) => new URL(path, site.url).toString();

export function breadcrumbLd(items: { name: string; href: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: absoluteUrl(it.href) })),
  };
}

export function offerLd(v: Variant, url: string) {
  if (!v.price) return undefined;
  return {
    "@type": "Offer",
    price: v.price.amount.toFixed(2),
    priceCurrency: "EUR",
    availability: v.availability === "on_order" ? "https://schema.org/BackOrder" : "https://schema.org/InStoreOnly",
    url,
    seller: { "@type": "Organization", name: site.name },
  };
}

export function productLd(s: Series, v: Variant, url: string, description: string | null) {
  const offer = offerLd(v, url);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: variantName(s, v),
    sku: v.code,
    url,
    ...(v.images.length ? { image: v.images.slice(0, 3) } : {}),
    ...(description ? { description } : {}),
    ...(s.brand ? { brand: { "@type": "Brand", name: s.brand } } : {}),
    ...(offer ? { offers: offer } : {}),
  };
}

/** Дните от работното време (content/site.ts) → schema.org */
const DAYS: Record<string, string[]> = {
  "Пн–Пт": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
  Сб: ["Saturday"],
  Нд: ["Sunday"],
};

export function localBusinessLd() {
  return {
    "@context": "https://schema.org",
    "@type": "HomeAndConstructionBusiness",
    name: site.name,
    url: site.url,
    telephone: site.phone.display.replace(/\s/g, ""),
    address: {
      "@type": "PostalAddress",
      streetAddress: site.showroom.address,
      addressLocality: site.showroom.city,
      addressCountry: "BG",
    },
    openingHoursSpecification: site.showroom.hours.flatMap((h) => {
      const [opens, closes] = h.time.split("–");
      return DAYS[h.days] && closes ? [{ "@type": "OpeningHoursSpecification", dayOfWeek: DAYS[h.days], opens, closes }] : [];
    }),
  };
}
