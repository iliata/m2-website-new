/**
 * SEO (решение 13, Фаза 3): BreadcrumbList, Product + Offer, LocalBusiness на шоурума.
 * Offer: цена в EUR с ДДС, мярката от данните; продава се само в шоурума (InStoreOnly). Наличност не се казва
 * (решение 41): няма InStock/BackOrder.
 * при „цена при запитване“ — без Offer (решение на собственика).
 */
import { site } from "@/content/site";
import type { Series, Variant } from "@/lib/catalog/types";
import { variantName } from "@/lib/catalog/query";
import { WEEK_ORDER, weekFromRows } from "@/lib/content/hours";
import type { Location } from "@/lib/content/types";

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
    priceSpecification: {
      "@type": "UnitPriceSpecification",
      // цена „от“ (врата от конфигуратора): най-ниската, не крайната
      ...(v.price.from ? { minPrice: v.price.amount.toFixed(2) } : {}),
      price: v.price.amount.toFixed(2),
      priceCurrency: "EUR",
      valueAddedTaxIncluded: true,
      ...(v.price.unit ? { unitText: v.price.unit } : {}),
    },
    availability: "https://schema.org/InStoreOnly",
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
    // изрязаните снимки са локални (/img/crops/…) — в JSON-LD адресът трябва да е пълен
    // схематичен чертеж (imageNote) не е снимка на продукта: не се подава като негово изображение
    ...(v.images.length && !s.imageNote ? { image: v.images.slice(0, 3).map(absoluteUrl) } : {}),
    ...(description ? { description } : {}),
    ...(s.brand ? { brand: { "@type": "Brand", name: s.brand } } : {}),
    ...(offer ? { offers: offer } : {}),
  };
}

/** schema.org: дните от седмицата, неделя = 0 */
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Шоурумът: адресът и седмичното работно време от панела („Обекти и работно време“), без него: content/site.ts */
export function localBusinessLd(showroom?: Pick<Location, "city" | "address" | "week">) {
  const where = showroom ?? { city: site.showroom.city, address: site.showroom.address, week: weekFromRows(site.showroom.hours) };
  // поредните дни с еднакви часове заедно, по реда на седмицата (Пн–Нд), както на сайта
  const groups: { days: number[]; opens: string; closes: string }[] = [];
  const order: readonly number[] = WEEK_ORDER;
  for (const d of WEEK_ORDER) {
    const h = where.week[d];
    const last = groups.at(-1);
    if (!h) continue;
    if (last && last.opens === h.open && last.closes === h.close && order.indexOf(last.days.at(-1)!) === order.indexOf(d) - 1) last.days.push(d);
    else groups.push({ days: [d], opens: h.open, closes: h.close });
  }
  return {
    "@context": "https://schema.org",
    "@type": "HomeAndConstructionBusiness",
    name: site.name,
    url: site.url,
    telephone: site.phone.display.replace(/\s/g, ""),
    address: {
      "@type": "PostalAddress",
      streetAddress: where.address,
      addressLocality: where.city,
      addressCountry: "BG",
    },
    openingHoursSpecification: groups.map((g) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: g.days.map((d) => DAY_NAMES[d]), opens: g.opens, closes: g.closes })),
  };
}