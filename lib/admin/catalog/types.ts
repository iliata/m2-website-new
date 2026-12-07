/**
 * Данните на панела за каталога, както ще ги пази базата (ADMIN_PLAN §3.1 и §4.2): `series_site`/`variant_site`
 * (тук в един запис на серия), `promotion`, оценката за пробване (ръчното спиране и ограничението на марка).
 * Данните от източника (код, име, размер, базова цена, единица, снимки) НЕ се пазят тук и не се пишат от панела.
 */
import type { SitePromotion, SiteSeriesFields } from "@/lib/catalog/site-fields";

/** Запис на сайта за една серия: публикуваното и черновата, ако има непубликувани промени */
export interface SeriesSiteRecord {
  /** id на серията, когато записът е създаден */
  key: string;
  /** кодовете на вариантите: по тях записът се намира след ново зареждане на каталога */
  codes: string[];
  published: SiteSeriesFields;
  /** null = няма непубликувани промени */
  draft: SiteSeriesFields | null;
  version: number;
  updatedAt: string;
  updatedBy: string | null;
  publishedAt: string | null;
  publishedBy: string | null;
}

/** Промоция (`promotion`): базовата цена е копие към момента на създаване, само за показване */
export interface PromotionRecord extends SitePromotion {
  variantName: string;
  baseAmount: number;
  currency: string;
  unit: string | null;
  createdAt: string;
  createdBy: string | null;
  stoppedBy: string | null;
}

export interface TryStop {
  code: string;
  reason: string;
  at: string;
  by: string | null;
}

export interface BrandRestriction {
  brand: string;
  reason: string;
  at: string;
  by: string | null;
}
