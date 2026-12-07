/**
 * Кое поле на кого е (ADMIN_SPEC §2, ADMIN_PLAN §4.2) и проверката на полетата на сайта.
 *
 * Панелът пише само полетата на сайта. Всичко, което идва от източника на продуктите (Gensoft), се отказва още
 * тук: формите, редакцията на едро и преките заявки към сървъра минават през `readSeriesForm` / `sanitizeFields`,
 * а хранилището изобщо няма метод, който да пише такова поле. Чисти функции.
 */
import { catalogAdminText as t } from "@/content/admin-catalog";
import {
  SITE_FILTER_KEYS,
  SITE_SERIES_KEYS,
  SITE_VARIANT_KEYS,
  type SiteFilters,
  type SiteSeriesFields,
  type SiteVariantFields,
} from "@/lib/catalog/site-fields";
import type { Category, Durability, Moisture, RoomKey, Series, Tone } from "@/lib/catalog/types";

/** Имената на полетата от източника: заявка, която носи някое от тях, се отказва цялата */
export const SOURCE_OWNED = [
  "name",
  "code",
  "sku",
  "price",
  "basePrice",
  "amount",
  "oldPrice",
  "secondaryPrice",
  "currency",
  "unit",
  "size",
  "format",
  "formatLabel",
  "images",
  "image",
  "brand",
  "collection",
  "colorName",
  "availability",
  "isPromo",
  "description",
  "attributes",
  "slug",
  "id",
] as const;

export const ROOMS: RoomKey[] = ["spalnya", "banya", "kabinet", "hol", "kuhnya", "koridor", "terasa"];
export const DURABILITIES: Durability[] = ["bedroom", "home", "family", "commercial"];
export const MOISTURES: Moisture[] = ["none", "kitchen", "bathroom"];
export const TONES: Tone[] = ["white", "light", "natural", "grey", "dark"];

export const LIMITS = { productType: 40, summary: 300, seoTitle: 70, seoDescription: 170, alt: 160 } as const;

export type FieldErrors = Record<string, string>;

/** Имената във формата, които принадлежат на източника (включително „v.<код>.price“ и подобни) */
export function sourceOwnedKeys(names: Iterable<string>): string[] {
  const owned = new Set<string>(SOURCE_OWNED);
  const hits: string[] = [];
  for (const name of names) {
    const last = name.split(".").pop() ?? name;
    if (owned.has(name) || owned.has(last)) hits.push(name);
  }
  return hits;
}

const text = (v: unknown, max: number): string | undefined => {
  if (typeof v !== "string") return undefined;
  const s = v.replace(/\s+/gu, " ").trim();
  return s ? s.slice(0, max) : undefined;
};

/**
 * Приема произволен вход и връща само позволените полета на сайта с позволени стойности за тази серия:
 * непознат ключ отпада, код на вариант от друга серия отпада, снимка, която не е на варианта, отпада.
 */
export function sanitizeFields(input: unknown, series: Series, categories: Category[]): { fields: SiteSeriesFields; errors: FieldErrors } {
  const errors: FieldErrors = {};
  const src = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const out: SiteSeriesFields = {};
  for (const key of Object.keys(src)) if (!(SITE_SERIES_KEYS as readonly string[]).includes(key)) errors[key] = t.errors.sourceOwned;

  if (src.visible === false) out.visible = false;
  const productType = text(src.productType, LIMITS.productType + 1);
  if (productType) {
    if (productType.length > LIMITS.productType) errors.productType = t.errors.tooLong(LIMITS.productType);
    else out.productType = productType;
  }
  const summary = text(src.summary, LIMITS.summary + 1);
  if (summary) {
    if (summary.length > LIMITS.summary) errors.summary = t.errors.tooLong(LIMITS.summary);
    else out.summary = summary;
  }
  if (typeof src.categoryId === "string" && src.categoryId && src.categoryId !== series.categoryId) {
    const cat = categories.find((c) => c.id === src.categoryId);
    if (!cat || !cat.sectionId) errors.categoryId = t.errors.category;
    else out.categoryId = cat.id;
  }
  const seoTitle = text(src.seoTitle, LIMITS.seoTitle + 1);
  if (seoTitle) {
    if (seoTitle.length > LIMITS.seoTitle) errors.seoTitle = t.errors.tooLong(LIMITS.seoTitle);
    else out.seoTitle = seoTitle;
  }
  const seoDescription = text(src.seoDescription, LIMITS.seoDescription + 1);
  if (seoDescription) {
    if (seoDescription.length > LIMITS.seoDescription) errors.seoDescription = t.errors.tooLong(LIMITS.seoDescription);
    else out.seoDescription = seoDescription;
  }

  const filters = sanitizeFilters(src.filters);
  if (Object.keys(filters).length) out.filters = filters;

  if (src.variants && typeof src.variants === "object") {
    const variants: Record<string, SiteVariantFields> = {};
    for (const [code, raw] of Object.entries(src.variants as Record<string, unknown>)) {
      const variant = series.variants.find((v) => v.code === code);
      if (!variant || !raw || typeof raw !== "object") continue;
      const r = raw as Record<string, unknown>;
      const v: SiteVariantFields = {};
      for (const key of Object.keys(r)) if (!(SITE_VARIANT_KEYS as readonly string[]).includes(key)) errors[`v.${code}.${key}`] = t.errors.sourceOwned;
      if (r.hidden === true) v.hidden = true;
      if (TONES.includes(r.tone as Tone)) v.tone = r.tone as Tone;
      if (typeof r.primaryImage === "string" && variant.images.includes(r.primaryImage)) v.primaryImage = r.primaryImage;
      if (r.imageRoles && typeof r.imageRoles === "object") {
        const roles = Object.fromEntries(
          Object.entries(r.imageRoles as Record<string, unknown>).filter(([src2, role]) => variant.images.includes(src2) && (role === "product" || role === "scene")),
        ) as SiteVariantFields["imageRoles"];
        if (roles && Object.keys(roles).length) v.imageRoles = roles;
      }
      if (r.imageAlts && typeof r.imageAlts === "object") {
        const alts: Record<string, string> = {};
        for (const [src2, alt] of Object.entries(r.imageAlts as Record<string, unknown>)) {
          const a = text(alt, LIMITS.alt + 1);
          if (!a || !variant.images.includes(src2)) continue;
          if (a.length > LIMITS.alt) errors[`alt.${code}.${variant.images.indexOf(src2)}`] = t.errors.tooLong(LIMITS.alt);
          else alts[src2] = a;
        }
        if (Object.keys(alts).length) v.imageAlts = alts;
      }
      if (Object.keys(v).length) variants[code] = v;
    }
    if (series.variants.length && series.variants.every((v) => variants[v.code]?.hidden)) errors.variants = t.errors.allHidden;
    if (Object.keys(variants).length) out.variants = variants;
  }
  return { fields: out, errors };
}

export function sanitizeFilters(input: unknown): SiteFilters {
  const src = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const out: SiteFilters = {};
  if (Array.isArray(src.rooms)) {
    const rooms = ROOMS.filter((r) => (src.rooms as unknown[]).includes(r));
    if (rooms.length) out.rooms = rooms;
  }
  if (DURABILITIES.includes(src.durability as Durability)) out.durability = src.durability as Durability;
  if (MOISTURES.includes(src.moisture as Moisture)) out.moisture = src.moisture as Moisture;
  if (typeof src.underfloorHeating === "boolean") out.underfloorHeating = src.underfloorHeating;
  return out;
}

/* ───────────────────────── Формата на редактора ───────────────────────── */

export type EditorTab = "osnovno" | "varianti" | "snimki" | "filtri" | "seo";
export const EDITOR_TABS: EditorTab[] = ["osnovno", "varianti", "snimki", "filtri", "seo"];

const str = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v : "";
};

/**
 * Един раздел на редактора → новите полета на сайта, върху сегашните (чернова или публикувано). Всеки раздел
 * сменя само своите полета. Форма, която носи поле от източника, се отказва цялата (`owned`).
 */
export function readSeriesForm(
  form: FormData,
  tab: EditorTab,
  current: SiteSeriesFields,
  series: Series,
  categories: Category[],
): { fields: SiteSeriesFields; errors: FieldErrors; owned: string[] } {
  const owned = sourceOwnedKeys(form.keys());
  const next: Record<string, unknown> = JSON.parse(JSON.stringify(current));
  const variants: Record<string, Record<string, unknown>> = { ...((next.variants as Record<string, Record<string, unknown>>) ?? {}) };
  const variantOf = (code: string) => (variants[code] = { ...(variants[code] ?? {}) });
  // формата изброява вариантите, които показва („vcode“): останалите не се пипат
  const shown = new Set(form.getAll("vcode").filter((c): c is string => typeof c === "string"));
  const present = series.variants.filter((v) => shown.has(v.code));

  if (tab === "osnovno") {
    next.visible = str(form, "visible") === "1" ? undefined : false;
    next.productType = str(form, "productType");
    next.summary = str(form, "summary");
    next.categoryId = str(form, "categoryId");
  } else if (tab === "varianti") {
    for (const v of present) variantOf(v.code).hidden = str(form, `hide.${v.code}`) === "1" ? true : undefined;
  } else if (tab === "snimki") {
    for (const v of present) {
      const target = variantOf(v.code);
      const roles: Record<string, string> = {};
      const alts: Record<string, string> = {};
      v.images.forEach((src, i) => {
        const role = str(form, `role.${v.code}.${i}`);
        if (role === "product" || role === "scene") roles[src] = role;
        const alt = str(form, `alt.${v.code}.${i}`);
        if (alt.trim()) alts[src] = alt;
      });
      target.imageRoles = roles;
      target.imageAlts = alts;
      const primary = Number.parseInt(str(form, `primary.${v.code}`), 10);
      target.primaryImage = Number.isInteger(primary) && v.images[primary] ? v.images[primary] : undefined;
    }
  } else if (tab === "filtri") {
    const heating = str(form, "underfloorHeating");
    next.filters = {
      rooms: form.getAll("rooms").filter((r): r is string => typeof r === "string"),
      durability: str(form, "durability"),
      moisture: str(form, "moisture"),
      underfloorHeating: heating === "yes" ? true : heating === "no" ? false : undefined,
    };
    for (const v of present) variantOf(v.code).tone = str(form, `tone.${v.code}`) || undefined;
  } else if (tab === "seo") {
    next.seoTitle = str(form, "seoTitle");
    next.seoDescription = str(form, "seoDescription");
  }
  next.variants = variants;
  const { fields, errors } = sanitizeFields(next, series, categories);
  return { fields, errors, owned };
}

/** Полетата на сайта с частична промяна върху тях (редакция на едро): филтрите се сливат, другото се заменя */
export const mergeFields = (base: SiteSeriesFields, patch: Partial<SiteSeriesFields>): SiteSeriesFields =>
  JSON.parse(JSON.stringify({ ...base, ...patch, ...(patch.filters ? { filters: { ...base.filters, ...patch.filters } } : {}) })) as SiteSeriesFields;

/* ───────────────────────── Разлики (преди → след) ───────────────────────── */

export interface FieldDiff {
  label: string;
  before: string;
  after: string;
}

const show = (v: string | undefined) => v?.trim() || t.diff.empty;

/** Какво точно се сменя, с думите на магазина: за „Публикувай“, за редакцията на едро и за прегледа */
export function diffFields(a: SiteSeriesFields, b: SiteSeriesFields, series: Series, categories: Category[]): FieldDiff[] {
  const d = t.diff;
  const out: FieldDiff[] = [];
  const add = (label: string, before: string, after: string) => {
    if (before !== after) out.push({ label, before, after });
  };
  const cat = (id?: string) => categories.find((c) => c.id === (id ?? series.categoryId))?.name ?? d.empty;
  add(d.visible, a.visible === false ? d.hidden : d.shown, b.visible === false ? d.hidden : d.shown);
  add(d.productType, show(a.productType), show(b.productType));
  add(d.summary, show(a.summary), show(b.summary));
  add(d.category, cat(a.categoryId), cat(b.categoryId));
  add(d.seoTitle, show(a.seoTitle), show(b.seoTitle));
  add(d.seoDescription, show(a.seoDescription), show(b.seoDescription));
  const fa = a.filters ?? {};
  const fb = b.filters ?? {};
  for (const key of SITE_FILTER_KEYS) add(t.filterLabel[key], filterText(key, fa), filterText(key, fb));
  for (const v of series.variants) {
    const va = a.variants?.[v.code] ?? {};
    const vb = b.variants?.[v.code] ?? {};
    const name = v.colorName ?? v.code;
    add(d.variantHidden(name), va.hidden ? d.hidden : d.shown, vb.hidden ? d.hidden : d.shown);
    add(d.variantTone(name), va.tone ? t.tone[va.tone] : d.empty, vb.tone ? t.tone[vb.tone] : d.empty);
    const num = (src?: string) => (src && v.images.includes(src) ? d.imageNo(v.images.indexOf(src) + 1) : d.auto);
    add(d.primary(name), num(va.primaryImage), num(vb.primaryImage));
    v.images.forEach((src, i) => {
      const role = (r?: string) => (r === "product" ? t.role.product : r === "scene" ? t.role.scene : d.auto);
      add(d.role(name, i + 1), role(va.imageRoles?.[src]), role(vb.imageRoles?.[src]));
      add(d.alt(name, i + 1), show(va.imageAlts?.[src]), show(vb.imageAlts?.[src]));
    });
  }
  return out;
}

export function filterText(key: (typeof SITE_FILTER_KEYS)[number], f: SiteFilters): string {
  const d = t.diff;
  if (key === "rooms") return f.rooms?.length ? f.rooms.map((r) => t.room[r]).join(", ") : d.empty;
  if (key === "durability") return f.durability ? t.durability[f.durability] : d.empty;
  if (key === "moisture") return f.moisture ? t.moisture[f.moisture] : d.empty;
  return typeof f.underfloorHeating === "boolean" ? (f.underfloorHeating ? t.yes : t.no) : d.empty;
}
