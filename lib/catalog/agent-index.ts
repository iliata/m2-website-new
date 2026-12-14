import { createHash } from "node:crypto";
import { variantName } from "./query";
import { categoryChain, CategoryTree, seriesHref } from "./routes";
import { activePromotions, applyFields, codeIndex, publishedFor, publicVariantPrice, sofiaToday, type PublishedSiteData } from "./site-fields";
import type { CatalogVisibility, Category, Price, Series, Variant } from "./types";

/**
 * Един ред от каталожния индекс за агента (docs/AGENT_CONTRACT.md §5.7). Старото id се казва `legacyElem` и е низ
 * или null, точно както при запитванията (§2.2). Вътре в сайта полето е `legacyItemId: number | null`
 * (ADMIN_PLAN §4.1, lib/catalog/types.ts); превръща се в низ само тук, на излизане.
 */
export interface AgentCatalogItem {
  code: string;
  legacyElem: string | null;
  name: string;
  canonicalUrl: string;
  categoryPath: string[];
  series: string;
  visibility: CatalogVisibility;
  publicPrice?: Price | null;
}

export function legacyItemIdOf({ legacyItemId, sourceUrl }: Pick<Variant, "legacyItemId" | "sourceUrl">): number | undefined {
  if (typeof legacyItemId === "number" && Number.isSafeInteger(legacyItemId) && legacyItemId > 0) return legacyItemId;
  if (!sourceUrl) return undefined;
  try {
    const url = new URL(sourceUrl);
    if (!["http:", "https:"].includes(url.protocol) || !["m2-bg.com", "www.m2-bg.com"].includes(url.hostname)) return undefined;
    const match = /^\/bg\/item\/(\d+)\/[^/]+\.htm$/i.exec(url.pathname);
    const id = match ? Number(match[1]) : 0;
    return Number.isSafeInteger(id) && id > 0 ? id : undefined;
  } catch {
    return undefined;
  }
}

// Keep the full source inventory, then apply the same published category and variant ordering as the website.
export function catalogIndexItems(categories: Category[], all: Series[], published: PublishedSiteData, origin: string, priceDay?: string): AgentCatalogItem[] {
  const tree = new CategoryTree(categories);
  const chainOf = categoryChain(tree);
  const publishedByCode = codeIndex(published);
  const codes = new Set<string>();
  const promotions = priceDay === undefined ? undefined : activePromotions(published.promotions, priceDay);
  const items: AgentCatalogItem[] = [];
  for (const base of all) {
    const fields = publishedFor(base, published, publishedByCode)?.fields;
    const series = fields ? applyFields(base, fields, categories) : base;
    const categoryPath = chainOf(series).reverse();
    const publishedCodes = new Set(series.variants.map(({ code }) => code));
    for (const variant of base.variants) {
      if (!variant.code.trim() || codes.has(variant.code) || !categoryPath.length) {
        throw new Error("Invalid catalog identity.");
      }
      codes.add(variant.code);
      const visibility = base.visibility === "archived" || variant.visibility === "archived" ? "archived"
        : fields?.visible === false || !publishedCodes.has(variant.code) || base.visibility === "hidden" || variant.visibility === "hidden" ? "hidden"
          : "public";
      // An unpublished variant must never reuse the bare URL of a different current default variant.
      const urlSeries = visibility === "public" ? series : { ...series, variants: [] };
      const legacyItemId = legacyItemIdOf(variant);
      const price = promotions && visibility === "public" ? publicVariantPrice(variant.price, promotions.get(variant.code)) : null;
      items.push({
        code: variant.code,
        legacyElem: legacyItemId === undefined ? null : String(legacyItemId),
        name: variantName(series, variant),
        canonicalUrl: new URL(seriesHref(urlSeries, tree, variant), origin).href,
        categoryPath,
        series: series.name,
        visibility,
        ...(promotions && { publicPrice: price ? { amount: price.amount, currency: price.currency, ...(price.unit !== undefined && { unit: price.unit }), ...(price.from && { from: true }) } : null }),
      });
    }
  }
  return items.sort((a, b) => a.code < b.code ? -1 : a.code > b.code ? 1 : 0);
}

export const priceExportDay = () => process.env.M2_AGENT_CATALOG_PUBLIC_PRICE === "1" ? sofiaToday() : undefined;

export function catalogOrigin(value?: string): string | null {
  try {
    const url = new URL(value ?? "");
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.href !== `${url.origin}/`) return null;
    return url.origin;
  } catch {
    return null;
  }
}

export type CatalogIdentity = { code: string } | { legacyElem: string };
export const matchesIdentity = (identity: CatalogIdentity, item: AgentCatalogItem) =>
  "code" in identity ? item.code === identity.code : item.legacyElem === identity.legacyElem;

export function uniqueCatalogItem(items: AgentCatalogItem[], identity: CatalogIdentity): AgentCatalogItem | null {
  const found = items.filter((item) => matchesIdentity(identity, item));
  return found.length === 1 ? found[0] : null;
}

export function parseCatalogIdentity(params: URLSearchParams): CatalogIdentity | null {
  const entries = [...params.entries()];
  if (entries.length !== 1) return null;
  const [[key, value]] = entries;
  if (key === "code" && value.trim() && value.length <= 256 && !/[\x00-\x1f\x7f]/.test(value)) return { code: value };
  if (key === "legacyElem" && /^[1-9]\d{0,15}$/.test(value) && Number.isSafeInteger(Number(value))) return { legacyElem: value };
  return null;
}

const hash = (value: string) => createHash("sha256").update(value).digest("hex");
export const catalogETag = (body: string) => `W/"${hash(body)}"`;

export function matchesCatalogETag(header: string | null, etag: string): boolean {
  if (header?.trim() === "*") return true;
  return header?.split(",").some((value) => value.trim().replace(/^W\//, "") === etag.slice(2)) ?? false;
}

export type CatalogQuery =
  | { limit: null }
  | { limit: number; cursor: string | null };

export function parseCatalogQuery(params: URLSearchParams): CatalogQuery | null {
  if ([...params.keys()].some((key) => key !== "limit" && key !== "cursor")) return null;
  if (params.getAll("limit").length > 1 || params.getAll("cursor").length > 1) return null;
  const size = params.get("limit");
  const cursor = params.get("cursor");
  if (size === null) return cursor === null ? { limit: null } : null;
  if (!/^[1-9]\d{0,3}$/.test(size) || Number(size) > 1000) return null;
  if (cursor !== null && !/^[A-Za-z0-9_-]{1,2048}$/.test(cursor)) return null;
  return { limit: Number(size), cursor };
}

/** Сметнатият индекс: редовете, готовото тяло на пълния отговор и неговият ETag. Смята се веднъж и се пази. */
export interface CatalogSnapshot {
  items: AgentCatalogItem[];
  total: number;
  /** тялото на пълния отговор (без `limit`) */
  body: string;
  etag: string;
  /** sha256 на пълното тяло: по него курсорът познава от кой образ е */
  revision: string;
}

export function catalogSnapshot(items: AgentCatalogItem[]): CatalogSnapshot {
  const body = JSON.stringify({ items, total: items.length, nextCursor: null });
  const revision = hash(body);
  return { items, total: items.length, body, etag: `W/"${revision}"`, revision };
}

/** `cursor_expired`: курсорът е от по-стар образ на каталога и страниците се събират отначало */
export function catalogIndexResponse(snapshot: CatalogSnapshot, query: CatalogQuery):
  { body: string; etag: string } | { error: "cursor_invalid" | "cursor_expired" } {
  const { items, total, revision } = snapshot;
  if (query.limit === null) return { body: snapshot.body, etag: snapshot.etag };
  let start = 0;
  if (query.cursor !== null) {
    let decoded: unknown;
    try {
      decoded = JSON.parse(Buffer.from(query.cursor, "base64url").toString("utf8"));
    } catch {
      return { error: "cursor_invalid" };
    }
    if (!Array.isArray(decoded) || decoded.length !== 2 || typeof decoded[0] !== "string"
      || !/^[0-9a-f]{64}$/.test(decoded[0]) || typeof decoded[1] !== "string") return { error: "cursor_invalid" };
    if (decoded[0] !== revision) return { error: "cursor_expired" };
    const previous = items.findIndex(({ code }) => code === decoded[1]);
    if (previous < 0 || previous === total - 1) return { error: "cursor_invalid" };
    start = previous + 1;
  }
  const end = start + query.limit;
  const page = items.slice(start, end);
  const nextCursor = end < total ? Buffer.from(JSON.stringify([revision, page[page.length - 1].code])).toString("base64url") : null;
  const body = JSON.stringify({ items: page, total, nextCursor });
  return { body, etag: catalogETag(body) };
}
