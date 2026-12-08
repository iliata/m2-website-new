import { sections } from "../../config/sections";
import { cardImages } from "./images";
import { productLayout, type ProductLayout } from "./presentation";
import { cardVariant } from "./query";
import { CategoryTree } from "./routes";
import type { Category, Product, Series, Variant } from "./types";

export const catalogQualityRules = {
  CQ001: { severity: "error", labelBg: "Дублиран код" },
  CQ002: { severity: "error", labelBg: "Дублиран адрес" },
  CQ003: { severity: "error", labelBg: "Липсва задължително поле" },
  CQ004: { severity: "error", labelBg: "Вариант без родител" },
  CQ005: { severity: "error", labelBg: "Липсващ продукт в инструмент" },
  CQ006: { severity: "error", labelBg: "Непублична цена" },
  CQ007: { severity: "warning", labelBg: "Без снимка" },
  CQ008: { severity: "warning", labelBg: "Липсващ локален файл" },
  CQ009: { severity: "info", labelBg: "Без написан alt текст" },
  CQ010: { severity: "warning", labelBg: "Празна категория или серия" },
  CQ011: { severity: "warning", labelBg: "Недостъпен от категория" },
  CQ012: { severity: "warning", labelBg: "Тестов текст" },
  CQ013: { severity: "warning", labelBg: "Повредена кодировка" },
  CQ014: { severity: "warning", labelBg: "Дублиран стар номер" },
  CQ015: { severity: "info", labelBg: "Очаквани липсващи стойности" },
  CQ016: { severity: "info", labelBg: "Външни снимки без проверка" },
  CQ017: { severity: "info", labelBg: "Зависимост от външни снимки" },
} as const;

export type CatalogQualityRule = keyof typeof catalogQualityRules;
export type QualitySeverity = "error" | "warning" | "info";
type Entity = "category" | "series" | "product" | "variant" | "visualizer" | "finder" | "dollhouse" | "catalog";
export type QualityFinding = {
  ruleId: CatalogQualityRule;
  severity: QualitySeverity;
  entityType: Entity;
  entityId: string;
  field: string;
  message: string;
  labelBg?: string;
  count?: number;
};

type OptionalFields<T> = { readonly [K in keyof T]?: T[K] | null };
// legacyItemId is in ADMIN_PLAN §4.1 and has the model's one type (lib/catalog/types.ts): a number, or null when unknown.
// The other spellings are accepted only if explicitly supplied.
type ImportIdentity = { canonicalUrl?: string; legacyItemId?: number | null; elemId?: string | number; elem_id?: string | number };
type CategoryRow = Pick<Category, "id"> & OptionalFields<Omit<Category, "id">> & Pick<ImportIdentity, "canonicalUrl">;
type ProductRow = Pick<Product, "id"> & OptionalFields<Omit<Product, "id">> & ImportIdentity;
type VariantRow = Pick<Variant, "id"> & OptionalFields<Omit<Variant, "id">> & ImportIdentity & { parentId?: string };
type SeriesRow = Pick<Series, "id"> & OptionalFields<Omit<Series, "id" | "variants">> & Pick<ImportIdentity, "canonicalUrl"> & { variants: readonly VariantRow[] };

export type ToolProductReference = {
  tool: "visualizer" | "finder" | "dollhouse";
  source: string;
  target: "product" | "variant" | "series" | "code";
  value: string;
  image?: string;
};

export type CatalogQualitySnapshot = {
  categories: readonly CategoryRow[];
  series: readonly SeriesRow[];
  products?: readonly ProductRow[];
  detachedVariants?: readonly VariantRow[];
  references?: readonly ToolProductReference[];
  /** Source-provided I/O results, keyed by the original image string. */
  localImages?: ReadonlyMap<string, boolean>;
  /** Supply only when the import source models lead time. A missing entry then means unknown. */
  leadTimes?: ReadonlyMap<string, number | string | null>;
};

type Owner = { entityType: Entity; entityId: string };
type Collision = Owner & { field: string };
const sectionPaths = new Map<string, string>(sections.map(({ id, href }) => [id, href]));
const uniqueSaleCategories = new Set(["razprodazhba", "promotsii"]);
const text = (value: string | null | undefined) => typeof value === "string" ? value.trim() : "";
const placeholder = /\b(?:lorem(?: ipsum)?|todo|tbd|placeholder|test(?: product| image)?)\b|(?:^|[^\p{L}])(?:тестов(?:а|и|о|ият|ите)?|примерен продукт|за попълване)(?=$|[^\p{L}])/iu;
const brokenEncoding = /\uFFFD|(?:[ÐÑ][\u0080-\u00BF\u0152\u0153\u0160\u0161\u0178\u017D\u017E\u0192\u02C6\u02DC\u2010-\u203A\u20AC\u2122]){2,}|(?:[РС][\u0080-\u00BF\u0400-\u045F\u0490\u0491\u2010-\u203A]){3,}/u;

export function isRemoteCatalogImage(image: string) {
  return /^(?:https?:)?\/\//i.test(image);
}

function rowImages(row: VariantRow | ProductRow) {
  const primary = "primaryImage" in row ? text(row.primaryImage) : "";
  const slots = "visualizer" in row ? row.visualizer : undefined;
  return new Set([...(row.images ?? []), primary, slots?.textureUrl, slots?.cutoutUrl].map(text).filter(Boolean));
}

export function catalogImagePaths(snapshot: CatalogQualitySnapshot): Set<string> {
  return new Set([
    ...snapshot.categories.map((row) => text(row.image)),
    ...snapshot.series.flatMap((row) => row.variants.flatMap((variant) => [...rowImages(variant)])),
    ...(snapshot.products ?? []).flatMap((row) => [...rowImages(row)]),
    ...(snapshot.detachedVariants ?? []).flatMap((row) => [...rowImages(row)]),
    ...(snapshot.references ?? []).map((reference) => text(reference.image)),
  ].filter(Boolean));
}

const privatePrice = /^(?:(?:supplier|internal|purchase|wholesale|acquisition|buy|dealer)(?:unit)?(?:price|cost)(?:exvat|incvat|amount|eur|bgn)?|(?:price|cost)(?:supplier|internal|purchase|wholesale|acquisition|buy|dealer)|(?:unit|landed|net|base|standard|product|supplier)?cost(?:price|amount|exvat|incvat|eur|bgn)?|pricecost|себестойност|(?:доставна|доставнаединична|покупна|вътрешна|складова|доставчик)цена|ценанадоставчик)$/iu;
const nonPublicScope = /^(?:supplier|internal|purchase|wholesale|acquisition|buy|dealer|доставчик)$/iu;

function privateFields(value: unknown, prefix = "", scoped = false): string[] {
  if (!value || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([key, child]) => {
    const field = prefix ? `${prefix}.${key}` : key;
    const normalized = key.replace(/[^\p{L}\p{N}]/gu, "");
    if (privatePrice.test(normalized) || (scoped && /^(?:price|unitPrice|basePrice|amount|цена)$/iu.test(normalized))) return [field];
    return privateFields(child, field, scoped || nonPublicScope.test(normalized));
  });
}

function canonicalPath(url: string) {
  const parsed = URL.parse(url, "https://catalog.invalid");
  if (!parsed) return url;
  const pathname = parsed.pathname.replace(/%[\da-f]{2}/gi, (encoded) => {
    const decoded = String.fromCharCode(parseInt(encoded.slice(1), 16));
    return /^[\w.~-]$/u.test(decoded) ? decoded : encoded.toUpperCase();
  });
  return pathname.replace(/\/+$/, "") || "/";
}

function cleanText(value: string) {
  return value.replace(/<[^>]*>/g, " ").replace(/&(nbsp|amp);/gi, " ");
}

export function checkCatalogQuality(snapshot: CatalogQualitySnapshot): QualityFinding[] {
  const findings: QualityFinding[] = [];
  const add = (ruleId: CatalogQualityRule, owner: Owner, field: string, message: string, count?: number, severity: QualitySeverity = catalogQualityRules[ruleId].severity) => {
    const { labelBg } = catalogQualityRules[ruleId];
    findings.push({ ruleId, severity, labelBg, ...owner, field, message, ...(count === undefined ? {} : { count }) });
  };
  const total = (ruleId: "CQ009" | "CQ015" | "CQ016" | "CQ017", field: string, message: string, count: number) =>
    add(ruleId, { entityType: "catalog", entityId: "catalog" }, field, message, count);
  const codes = new Map<string, Collision[]>();
  const slugs = new Map<string, Collision[]>();
  const canonicals = new Map<string, Collision[]>();
  const legacyIds = new Map<string, Collision[]>();
  const record = (index: Map<string, Collision[]>, key: string, owner: Owner, field: string) => {
    if (!key) return;
    const items = index.get(key) ?? [];
    items.push({ ...owner, field });
    index.set(key, items);
  };
  function checkText(owner: Owner, fields: Record<string, string | null | undefined>) {
    for (const [field, raw] of Object.entries(fields)) {
      const value = cleanText(text(raw));
      if (placeholder.test(value)) add("CQ012", owner, field, "Contains placeholder or test text.");
      if (brokenEncoding.test(value)) add("CQ013", owner, field, "Contains possible broken Cyrillic encoding.");
    }
  }
  function checkAttributes(owner: Owner, attributes?: Record<string, string> | null) {
    if (attributes) {
      checkText(owner, Object.fromEntries(Object.entries(attributes).map(([field, value]) => [`attributes.${field}`, value])));
    }
  }
  function checkPublic(owner: Owner, row: object) {
    for (const field of privateFields(row)) add("CQ006", owner, field, "Non-public price field is present in public data.");
  }
  function checkImage(owner: Owner, image: string) {
    if (!isRemoteCatalogImage(image) && snapshot.localImages?.get(image) === false) {
      add("CQ008", owner, "images", `Local image file is missing: ${image}`);
    }
  }

  const categories = new Map(snapshot.categories.map((category) => [category.id, category]));
  const seriesIds = new Set(snapshot.series.map(({ id }) => id));
  const productIds = new Set(snapshot.products?.map(({ id }) => id));
  const variantIds = new Set<string>();
  const usedCategories = new Set<string>();
  const listed = new Map<string, { priceMissing: boolean; stockMissing: boolean }>();
  const tree = new CategoryTree([...snapshot.categories] as Category[]);
  let missingAuthoredAlts = 0;
  let allRemote = 0;
  let noLocalFallback = 0;

  function categoryChain(categoryId: string, section: string) {
    const chain: CategoryRow[] = [];
    const seen = new Set<string>();
    let id = categoryId;
    while (id) {
      const category = categories.get(id);
      if (!category || seen.has(id) || category.sectionId !== section || !text(category.slug) || !sectionPaths.has(section)) return [];
      seen.add(id);
      chain.push(category);
      id = text(category.parentId);
    }
    return chain;
  }

  function checkAddress(owner: Owner, slug: string, namespace: string, canonical?: string) {
    if (slug) record(slugs, JSON.stringify([namespace, slug]), owner, "slug");
    if (canonical) record(canonicals, canonicalPath(canonical), owner, "canonicalUrl");
  }
  function checkArticle(row: ProductRow | VariantRow, owner: Owner, layout?: ProductLayout, fallback?: VariantRow) {
    const id = row.id;
    if (!text(row.name)) add("CQ003", owner, "name", "Product name is missing.");
    if (!text(row.code)) add("CQ003", owner, "code", "Product code is missing.");
    record(codes, text(row.code), owner, "code");
    const legacy = row.legacyItemId ?? row.elemId ?? row.elem_id;
    if (legacy != null) record(legacyIds, String(legacy).trim(), owner, "legacyItemId");
    checkText(owner, { name: row.name, slug: row.slug, ...("lead" in row ? { lead: row.lead, colorName: row.colorName } : {}),
      ...("description" in row ? { description: row.description } : {}) });
    if ("attributes" in row) checkAttributes(owner, row.attributes);
    checkPublic(owner, row);
    for (const image of rowImages(row)) checkImage(owner, image);
    // The catalog's role-based photo fallback is also used when there is no explicit selection.
    const images = (row.images ?? []).map(text);
    const explicit = "primaryImage" in row ? text(row.primaryImage) : "";
    const selected = cardImages({ images, imageRoles: "imageRoles" in row ? row.imageRoles ?? undefined : undefined, primaryImage: explicit }, layout).primary;
    if (!selected
      || (explicit && !images.includes(explicit))) {
      add("CQ007", owner, "primaryImage", "Main image is missing or the selected image is not in the gallery.");
    }
    if (owner.entityType === "variant") {
      const alts = (row as VariantRow).imageAlts;
      const gallery = new Set(images.filter(Boolean));
      for (const image of gallery) {
        if (!text(alts?.[image])) missingAuthoredAlts++;
        else checkText(owner, { imageAlts: alts?.[image] });
      }
      // Product detail uses nullish fallback. An explicit empty string bypasses the generated text.
      // Catalog thumbnails with empty alt use accessible link names and are decorative.
      const main = selected ?? (!images.length && fallback?.images
        ? cardImages({ images: fallback.images, imageRoles: fallback.imageRoles ?? undefined, primaryImage: fallback.primaryImage ?? undefined }, layout).primary
        : undefined);
      if (main && alts?.[main] != null && !text(alts[main])) {
        add("CQ009", owner, "imageAlts", `Main product image renders with empty alt text: ${main}`, undefined, "warning");
      }
      if (gallery.size && [...gallery].every(isRemoteCatalogImage)) allRemote++;
      if (![...gallery].some((image) => !isRemoteCatalogImage(image) && snapshot.localImages?.get(image) !== false)) noLocalFallback++;
    }
    listed.set(id, { priceMissing: row.price == null, stockMissing: row.availability == null || row.availability === "unknown" });
  }

  function checkVariant(variant: VariantRow, parent?: SeriesRow, layout?: ProductLayout, fallback?: VariantRow) {
    const owner: Owner = { entityType: "variant", entityId: variant.id };
    variantIds.add(variant.id);
    if (variant.parentId !== undefined
      ? !seriesIds.has(variant.parentId) && !productIds.has(variant.parentId)
      : !parent) {
      add("CQ004", owner, "parentId", "Variant parent is missing from the catalog.");
    }
    checkAddress(owner, text(variant.slug), `variant:${parent?.id ?? variant.parentId ?? ""}`, text(variant.canonicalUrl));
    checkArticle(variant, owner, layout, fallback);
  }

  for (const series of snapshot.series) {
    const owner: Owner = { entityType: "series", entityId: series.id };
    const { variants, ...publicFields } = series;
    const chain = categoryChain(text(series.categoryId), text(series.sectionId));
    const root = chain.at(-1);
    const section = sectionPaths.get(text(series.sectionId));
    const slug = text(series.slug);
    const canonical = text(series.canonicalUrl) || (section && root && slug ? `${section}/${root.slug}/${slug}` : undefined);
    if (!text(series.name)) add("CQ003", owner, "name", "Series name is missing.");
    if (!text(series.categoryId)) add("CQ003", owner, "categoryId", "Series category is missing.");
    if (!chain.length) add("CQ011", owner, "categoryId", `No valid category chain for ${text(series.categoryId) || "(empty)"}.`);
    if (!variants.length) add("CQ010", owner, "variants", "Series has no variants.");
    else for (const category of chain) usedCategories.add(category.id);
    checkAddress(owner, slug, "series", canonical);
    checkText(owner, { name: series.name, slug, description: series.description, productType: series.productType,
      "seo.title": series.seo?.title, "seo.description": series.seo?.description });
    checkAttributes(owner, series.attributes);
    checkPublic(owner, publicFields);
    const layout = root ? productLayout(series as Series, tree) : undefined;
    const fallback = variants.some((variant) => !variant.images?.length)
      ? cardVariant({ ...series, variants: variants.map((variant) => ({ ...variant, images: variant.images ?? [] })) } as Series)
      : undefined;
    for (const variant of variants) checkVariant(variant, series, layout, fallback);
  }

  for (const product of snapshot.products ?? []) {
    // Legacy Product is another view of the same article when the variant ID is identical.
    if (variantIds.has(product.id)) continue;
    const owner: Owner = { entityType: "product", entityId: product.id };
    const categoryId = text(product.categoryId);
    const chain = categoryChain(categoryId, text(product.sectionId) || text(categories.get(categoryId)?.sectionId));
    if (!categoryId) add("CQ003", owner, "categoryId", "Product category is missing.");
    if (!chain.length) add("CQ011", owner, "categoryId", `No valid category chain for ${categoryId || "(empty)"}.`);
    for (const category of chain) usedCategories.add(category.id);
    checkAddress(owner, text(product.slug), "product", text(product.canonicalUrl));
    checkArticle(product, owner);
  }
  for (const variant of snapshot.detachedVariants ?? []) checkVariant(variant);

  for (const category of snapshot.categories) {
    const owner: Owner = { entityType: "category", entityId: category.id };
    const section = sectionPaths.get(text(category.sectionId));
    const slug = text(category.slug);
    const sale = !category.sectionId && uniqueSaleCategories.has(slug);
    if (!sale && !usedCategories.has(category.id)) add("CQ010", owner, "products", "Category has no reachable products, including descendants.");
    checkAddress(owner, slug, "category", text(category.canonicalUrl) ||
      (sale ? `/kategorii/${slug}` : !category.parentId && section && slug ? `${section}/${slug}` : undefined));
    checkText(owner, { name: category.name, description: category.description, slug });
    checkPublic(owner, category);
    if (text(category.image)) checkImage(owner, text(category.image));
  }

  for (const reference of snapshot.references ?? []) {
    const { tool, value, target, source } = reference;
    const ids = { series: seriesIds, variant: variantIds, product: productIds, code: codes };
    const owner: Owner = { entityType: tool, entityId: value };
    if (!ids[target].has(value) && !(target === "product" && variantIds.has(value))) {
      add("CQ005", owner, source, `Referenced ${target} is not in the catalog.`);
    }
    if (text(reference.image)) checkImage(owner, text(reference.image));
  }

  function reportCollisions(index: Map<string, Collision[]>, ruleId: "CQ001" | "CQ002" | "CQ014", kind: string) {
    for (const [key, owners] of index) {
      if (owners.length < 2) continue;
      const group = owners.map(({ entityType, entityId }) => `${entityType}:${entityId}`).join(", ");
      const value = kind === "slug" ? (JSON.parse(key) as [string, string])[1] : key;
      for (const { field, ...owner } of owners) add(ruleId, owner, field, `Duplicate ${kind} "${value}" shared by ${group}.`);
    }
  }
  reportCollisions(codes, "CQ001", "code");
  reportCollisions(slugs, "CQ002", "slug");
  reportCollisions(canonicals, "CQ002", "canonical URL");
  reportCollisions(legacyIds, "CQ014", "legacy item ID");

  const articles = [...listed.values()];
  total("CQ009", "imageAlts", "Variant image entries without authored alt text, including entries with automatic fallback.", missingAuthoredAlts);
  total("CQ015", "price", `Articles without price (of ${listed.size}).`, articles.filter((a) => a.priceMissing).length);
  total("CQ015", "stock", `Articles with unknown stock (of ${listed.size}).`, articles.filter((a) => a.stockMissing).length);
  const leadTime = snapshot.leadTimes;
  total("CQ015", "leadTime", leadTime ? `Articles without lead time (of ${listed.size}).` : "Lead time is not modeled. No rows assessed.",
    leadTime ? [...listed.keys()].filter((id) => !text(leadTime.get(id)?.toString())).length : 0);
  const remoteImages = [...catalogImagePaths(snapshot)].filter(isRemoteCatalogImage);
  total("CQ016", "images", "Distinct image URLs not checked (remote).", remoteImages.length);
  const domains = new Map<string, number>();
  for (const image of remoteImages) {
    const hostname = URL.parse(image, "https://catalog.invalid")?.hostname || "(invalid URL)";
    domains.set(hostname, (domains.get(hostname) ?? 0) + 1);
  }
  for (const [domain, count] of [...domains].sort(([nameA, countA], [nameB, countB]) => countB - countA || nameA.localeCompare(nameB))) {
    total("CQ017", domain, "Distinct image URLs not checked (remote).", count);
  }
  total("CQ017", "allRemoteVariants", "Variants with at least one gallery image and only remote gallery images.", allRemote);
  total("CQ017", "variantsWithoutLocalFallback", "Variants with no usable local gallery image, including variants without any photos.", noLocalFallback);
  return findings;
}

export function catalogQualityExitCode(findings: readonly QualityFinding[], strict = false): 0 | 1 {
  return findings.some(({ severity }) => severity === "error" || (strict && severity === "warning")) ? 1 : 0;
}
