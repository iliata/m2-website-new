/**
 * Данните само за сайта (ADMIN_SPEC §2, ADMIN_PLAN §4.2): видимост, етикет за вида продукт, кратко описание,
 * характеристики за филтрите, SEO, главна снимка и вид на снимките, спиране на пробването, промоции.
 *
 * Те НЕ стоят в каталога от източника (сега data/catalog.json, после Gensoft), а отделно, и се наслагват върху него
 * при четене. Ключът е кодът на варианта (идентичността в източника); записът на серия пази и кодовете на вариантите
 * си, за да се намери и след ново зареждане или прегрупиране, когато id на серията може да е друг.
 *
 * Чисти функции, без четене на файлове: ползват ги публичният слой (site-source.ts) и панелът (преглед на чернова).
 */
import type { Category, Durability, Moisture, Price, RoomKey, Series, Tone, Variant } from "./types";

export type SiteImageRole = "product" | "scene";

/** Характеристиките за филтрите, които панелът попълва на ниво серия */
export interface SiteFilters {
  rooms?: RoomKey[];
  durability?: Durability;
  moisture?: Moisture;
  underfloorHeating?: boolean;
}

/** Полета на сайта за един вариант (ключ: кодът му) */
export interface SiteVariantFields {
  hidden?: boolean;
  tone?: Tone;
  /** адресът на снимката, която води на картата и на страницата */
  primaryImage?: string;
  /** вид на снимката по адрес: „Продуктова“ или „В интериор“ */
  imageRoles?: Record<string, SiteImageRole>;
  imageAlts?: Record<string, string>;
}

/** Полета на сайта за една серия. Липсващо поле = стойността от източника или от правилата на сайта. */
export interface SiteSeriesFields {
  /** false = скрита от сайта */
  visible?: boolean;
  productType?: string;
  summary?: string;
  /** категорията на сайта (връзката към категорията в източника е отделна, ADMIN_PLAN §4.2) */
  categoryId?: string;
  /** колекцията в Баня, решена в панела: „Марка|Име“ или „-“ за „без колекция“ (DECISIONS.md № 139) */
  collectionRef?: string;
  filters?: SiteFilters;
  seoTitle?: string;
  seoDescription?: string;
  variants?: Record<string, SiteVariantFields>;
}

/** Промоция за един вариант. Датите са ГГГГ-ММ-ДД по софийско време, краят е включителен (ADMIN_SPEC §5). */
export interface SitePromotion {
  id: string;
  code: string;
  price: number;
  startsOn: string;
  endsOn: string;
  /** предсрочно спиране: моментът (ISO); от него промоцията не важи */
  stoppedAt?: string | null;
}

export interface PublishedSeries {
  /** кодовете на вариантите към момента на публикуване: по тях записът се намира след ново зареждане */
  codes: string[];
  fields: SiteSeriesFields;
}

/** Публикуваното: единственото, което публичният сайт чете. Черновите не са тук. */
export interface PublishedSiteData {
  format: 1;
  series: Record<string, PublishedSeries>;
  promotions: SitePromotion[];
  /** спрени за пробване: код → причина */
  tryStops: Record<string, string>;
  /** ограничени марки: марка → причина; има предимство пред всичко друго за пробването */
  restrictedBrands: Record<string, string>;
}

export const emptySiteData = (): PublishedSiteData => ({ format: 1, series: {}, promotions: [], tryStops: {}, restrictedBrands: {} });

/** Полетата, които панелът може да пише. Всичко друго идва от източника и не се приема от никоя форма. */
export const SITE_SERIES_KEYS = ["visible", "productType", "summary", "categoryId", "collectionRef", "filters", "seoTitle", "seoDescription", "variants"] as const;
export const SITE_VARIANT_KEYS = ["hidden", "tone", "primaryImage", "imageRoles", "imageAlts"] as const;
export const SITE_FILTER_KEYS = ["rooms", "durability", "moisture", "underfloorHeating"] as const;

/* ───────────────────────── Промоции ───────────────────────── */

const dayFmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Sofia", year: "numeric", month: "2-digit", day: "2-digit" });
/** Днешната дата в София (ГГГГ-ММ-ДД): по нея започват и свършват промоциите */
export const sofiaToday = (now: Date = new Date()): string => dayFmt.format(now);

export type PromoState = "upcoming" | "active" | "finished";

/** today: ГГГГ-ММ-ДД в София. Активна е от 00:00 на първия ден до края на последния ден включително. */
export function promoState(p: Pick<SitePromotion, "startsOn" | "endsOn" | "stoppedAt">, today: string): PromoState {
  if (p.stoppedAt) return "finished";
  if (today < p.startsOn) return "upcoming";
  return today <= p.endsOn ? "active" : "finished";
}

export function activePromotions(promotions: SitePromotion[], today: string): Map<string, SitePromotion> {
  const out = new Map<string, SitePromotion>();
  for (const p of promotions) if (promoState(p, today) === "active") out.set(p.code, p);
  return out;
}

export function publicVariantPrice(price: Price | null, promo?: SitePromotion): Price | null {
  return promo && price && promo.price < price.amount ? { ...price, amount: promo.price } : price;
}

/* ───────────────────────── Пробване ───────────────────────── */

const norm = (s: string) => s.trim().toLocaleLowerCase("bg");

/** Марката на серията е ограничена: по полето за марка или, ако то липсва в данните, по дума в името */
export function restrictedBrandOf(series: Pick<Series, "brand" | "name">, restricted: Record<string, string>): string | null {
  for (const brand of Object.keys(restricted)) {
    const b = norm(brand);
    if (!b) continue;
    if (series.brand ? norm(series.brand) === b : norm(series.name).split(/[^\p{L}\p{N}]+/u).includes(b)) return brand;
  }
  return null;
}

/* ───────────────────────── Наслагване ───────────────────────── */

const cheaper = (a: Price | null, b: Price | null) => (!a ? b : !b ? a : b.amount < a.amount ? b : a);
const fact = <T,>(value: T) => ({ value, source: "review" as const, confident: true });

function applyVariant(v: Variant, f: SiteVariantFields | undefined, summary: string | undefined): Variant {
  if (!f && !summary) return v;
  const out: Variant = { ...v };
  if (summary) out.lead = summary;
  if (!f) return out;
  if (f.tone) out.tone = fact(f.tone);
  if (f.imageRoles && Object.keys(f.imageRoles).length)
    out.imageRoles = v.images.map((src, i) => f.imageRoles?.[src] ?? v.imageRoles?.[i] ?? "unknown");
  if (f.primaryImage && v.images.includes(f.primaryImage)) out.primaryImage = f.primaryImage;
  if (f.imageAlts) {
    const alts = Object.fromEntries(Object.entries(f.imageAlts).filter(([src, alt]) => alt.trim() && v.images.includes(src)));
    if (Object.keys(alts).length) out.imageAlts = alts;
  }
  return out;
}

/** Серията с полетата на сайта върху нея. Ползва се и за прегледа на чернова. Скритите варианти отпадат. */
export function applyFields(series: Series, fields: SiteSeriesFields, categories: Category[] = []): Series {
  const out: Series = { ...series };
  if (fields.productType?.trim()) out.productType = fields.productType.trim();
  const summary = fields.summary?.trim() || undefined;
  if (fields.categoryId && fields.categoryId !== series.categoryId) {
    const cat = categories.find((c) => c.id === fields.categoryId);
    if (cat?.sectionId) {
      out.categoryId = cat.id;
      out.sectionId = cat.sectionId;
    }
  }
  if (fields.collectionRef?.trim()) out.collectionRef = fields.collectionRef.trim();
  const fl = fields.filters;
  if (fl && Object.keys(fl).length) {
    out.characteristics = { ...series.characteristics };
    if (fl.rooms?.length) out.characteristics.rooms = fact(fl.rooms);
    if (fl.durability) out.characteristics.durability = fact(fl.durability);
    if (fl.moisture) out.characteristics.moisture = fact(fl.moisture);
    if (typeof fl.underfloorHeating === "boolean") out.characteristics.underfloorHeating = fact(fl.underfloorHeating);
  }
  if (fields.seoTitle?.trim() || fields.seoDescription?.trim())
    out.seo = { title: fields.seoTitle?.trim() || undefined, description: fields.seoDescription?.trim() || undefined };
  if (fields.variants || summary) {
    out.variants = series.variants
      .filter((v) => !fields.variants?.[v.code]?.hidden)
      .map((v) => applyVariant(v, fields.variants?.[v.code], summary));
    if (out.variants.length !== series.variants.length) out.priceFrom = out.variants.reduce<Price | null>((acc, v) => cheaper(acc, v.price), null);
  }
  return out;
}

/** Записът на сайта за серия: по id, а ако серията е с ново id след зареждане, по кода на някой неин вариант */
export function publishedFor(series: Series, data: PublishedSiteData, byCode?: Map<string, string>): PublishedSeries | undefined {
  const direct = data.series[series.id];
  if (direct) return direct;
  const index = byCode ?? codeIndex(data);
  for (const v of series.variants) {
    const key = index.get(v.code);
    if (key) return data.series[key];
  }
  return undefined;
}

export function codeIndex(data: PublishedSiteData): Map<string, string> {
  const index = new Map<string, string>();
  for (const [key, rec] of Object.entries(data.series)) for (const code of rec.codes) if (!index.has(code)) index.set(code, key);
  return index;
}

/**
 * Каталогът, както го вижда публичният сайт: публикуваните полета, без скритите серии и варианти, с активните
 * промоции (цената става промоционалната, базовата отива в „стара цена“) и с отбелязаните спрени за пробване.
 * Серия без нищо за наслагване се връща същата (без копие).
 */
export function applySiteData(all: Series[], categories: Category[], data: PublishedSiteData, today: string): Series[] {
  const byCode = codeIndex(data);
  const promos = activePromotions(data.promotions, today);
  const stops = data.tryStops;
  const hasStops = Object.keys(stops).length > 0;
  const hasBrands = Object.keys(data.restrictedBrands).length > 0;
  const out: Series[] = [];
  for (const base of all) {
    const rec = publishedFor(base, data, byCode);
    if (rec?.fields.visible === false) continue;
    let s = rec ? applyFields(base, rec.fields, categories) : base;
    if (!s.variants.length) continue;
    const brandOff = hasBrands && !!restrictedBrandOf(s, data.restrictedBrands);
    const touched = s.variants.some((v) => promos.has(v.code) || brandOff || (hasStops && v.code in stops));
    if (touched) {
      const variants = s.variants.map((v) => {
        const promo = promos.get(v.code);
        const stopped = brandOff || (hasStops && v.code in stops);
        if (!promo && !stopped) return v;
        const next: Variant = { ...v };
        // промоцията важи само върху базова цена в същата валута и мярка и само ако е по-ниска (ADMIN_SPEC §4)
        const price = publicVariantPrice(v.price, promo);
        if (price !== v.price) {
          next.oldPrice = v.price;
          next.price = price;
          next.isPromo = true;
        }
        if (stopped) next.tryStopped = true;
        return next;
      });
      s = { ...s, variants, priceFrom: variants.reduce<Price | null>((acc, v) => cheaper(acc, v.price), null) };
    }
    out.push(s);
  }
  return out;
}
