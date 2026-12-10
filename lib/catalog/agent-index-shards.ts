/**
 * Каталожният индекс за агента (docs/AGENT_CONTRACT.md §5.7) на парчета, за Cloudflare Workers.
 *
 * Индексът е около 7300 реда и 3 MB: една заявка в Workers няма време да го сметне от каталога. Затова се смята при
 * `npm run shards` и се записва готов:
 *
 *   agent-index/meta.json     адресът на сайта, броят, ревизията (ETag на пълния отговор), първият код на всяка страница
 *   agent-index/full.json     готовото тяло на пълния отговор (без `limit`): връща се както е
 *   agent-index/p<n>.json     редовете по `AGENT_INDEX_PAGE`, подредени по код
 *
 * Заявка със `limit` чете само страниците, в които попада. Отговорите са същите байт по байт като от
 * `catalogIndexResponse` върху целия индекс (agent-index-shards.test.ts).
 *
 * Адресът на сайта (`M2_AGENT_CATALOG_ORIGIN`) е част от всеки ред, затова е известен при сборката. Ако сайтът върви
 * с друг адрес от записания, отговорът е 503 `not_configured`, не грешни връзки.
 *
 * Без Next и без „server-only“: четецът идва отвън.
 */
import type { DataReader } from "@/lib/storage/data-files";
import { catalogETag, catalogIndexItems, catalogSnapshot, matchesIdentity, type AgentCatalogItem, type CatalogIdentity, type CatalogQuery } from "./agent-index";
import { bucketOf } from "./shards";
import type { PublishedSiteData } from "./site-fields";
import type { Category, Series } from "./types";

export const AGENT_INDEX_PAGE = 250;

export interface AgentIndexMeta {
  origin: string;
  total: number;
  revision: string;
  etag: string;
  /** първият код на всяка страница, по реда на страниците */
  firstCodes: string[];
}

const indexFiles = (priced: boolean) => {
  const dir = priced ? "agent-index-priced" : "agent-index";
  return {
    meta: `${dir}/meta.json`,
    full: `${dir}/full.json`,
    page: (n: number) => `${dir}/p${n}.json`,
  };
};
const elemFile = (elem: string) => `agent-index/elem-${bucketOf(elem, 64)}.json`;

export function buildAgentIndexShards(categories: Category[], series: Series[], published: PublishedSiteData, origin: string, priceDay?: string): Map<string, string> {
  const file = indexFiles(priceDay !== undefined);
  const snapshot = catalogSnapshot(catalogIndexItems(categories, series, published, origin, priceDay));
  const files = new Map<string, string>();
  const firstCodes: string[] = [];
  for (let start = 0, n = 0; start < snapshot.total; start += AGENT_INDEX_PAGE, n++) {
    const page = snapshot.items.slice(start, start + AGENT_INDEX_PAGE);
    firstCodes.push(page[0].code);
    files.set(file.page(n), JSON.stringify(page));
  }
  const meta: AgentIndexMeta = { origin, total: snapshot.total, revision: snapshot.revision, etag: snapshot.etag, firstCodes };
  files.set(file.meta, JSON.stringify(meta));
  files.set(file.full, snapshot.body);
  if (priceDay === undefined) {
    const records = new Map<string, Record<string, string | null>>();
    for (const { legacyElem, code } of snapshot.items) {
      if (legacyElem === null) continue;
      const name = elemFile(legacyElem);
      let bucket = records.get(name);
      if (!bucket) records.set(name, bucket = {});
      bucket[legacyElem] = Object.hasOwn(bucket, legacyElem) ? null : code;
    }
    for (const [name, bucket] of records) files.set(name, JSON.stringify(bucket));
  }
  return files;
}

export type AgentIndexAnswer = { body: string; etag: string } | { error: "cursor_invalid" | "cursor_expired" | "not_configured" };

function pageForCode(firstCodes: string[], code: string): number {
  let low = 0;
  let high = firstCodes.length - 1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (firstCodes[middle] <= code) low = middle + 1;
    else high = middle - 1;
  }
  return high;
}

function indexReader(read: DataReader, priced: boolean) {
  const file = indexFiles(priced);
  let held: AgentIndexMeta | undefined;
  const need = async (name: string) => {
    const text = await read(name);
    if (text === null) throw new Error(`Agent catalog index is missing: ${name}`);
    return text;
  };
  const meta = async () => held ??= JSON.parse(await need(file.meta)) as AgentIndexMeta;
  const page = async (n: number) => JSON.parse(await need(file.page(n))) as AgentCatalogItem[];
  return { meta, page, full: () => need(file.full) };
}

export function createShardedAgentIndex(read: DataReader, priced = false): (origin: string, query: CatalogQuery) => Promise<AgentIndexAnswer> {
  const { meta, page, full } = indexReader(read, priced);
  return async (origin, query) => {
    const { origin: built, total, revision, etag, firstCodes } = await meta();
    if (built !== origin) return { error: "not_configured" };
    if (query.limit === null) return { body: await full(), etag };

    let start = 0;
    if (query.cursor !== null) {
      // същите проверки като в catalogIndexResponse; кодът се търси само в страницата, в която може да е
      let code: unknown;
      try {
        const decoded: unknown = JSON.parse(Buffer.from(query.cursor, "base64url").toString("utf8"));
        code = Array.isArray(decoded) && decoded.length === 2 && typeof decoded[0] === "string" && /^[0-9a-f]{64}$/.test(decoded[0]) ? decoded : null;
      } catch {
        code = null;
      }
      if (!code) return { error: "cursor_invalid" };
      const [cursorRevision, lastCode] = code as [string, unknown];
      if (typeof lastCode !== "string") return { error: "cursor_invalid" };
      if (cursorRevision !== revision) return { error: "cursor_expired" };
      // последната страница, чийто първи код не е след търсения
      const found = pageForCode(firstCodes, lastCode);
      if (found < 0) return { error: "cursor_invalid" };
      const at = (await page(found)).findIndex((item) => item.code === lastCode);
      const previous = at < 0 ? -1 : found * AGENT_INDEX_PAGE + at;
      if (previous < 0 || previous === total - 1) return { error: "cursor_invalid" };
      start = previous + 1;
    }

    const end = Math.min(total, start + query.limit);
    const first = Math.floor(start / AGENT_INDEX_PAGE);
    const last = Math.floor((end - 1) / AGENT_INDEX_PAGE);
    const pages = await Promise.all(Array.from({ length: last - first + 1 }, (_, i) => page(first + i)));
    const window = pages.flat();
    const offset = first * AGENT_INDEX_PAGE;
    const items = window.slice(start - offset, end - offset);
    const nextCursor = end < total ? Buffer.from(JSON.stringify([revision, items[items.length - 1].code])).toString("base64url") : null;
    const body = JSON.stringify({ items, total, nextCursor });
    return { body, etag: catalogETag(body) };
  };
}

export function createShardedCatalogLookup(read: DataReader, priced = false) {
  const { meta, page } = indexReader(read, priced);
  return async (identity: CatalogIdentity, origin?: string): Promise<AgentCatalogItem | null | "not_configured"> => {
    const index = await meta();
    if (origin && index.origin !== origin) return "not_configured";
    let code: string;
    if ("code" in identity) code = identity.code;
    else {
      const text = await read(elemFile(identity.legacyElem));
      const bucket = text ? JSON.parse(text) as Record<string, string | null> : {};
      const found = bucket[identity.legacyElem];
      if (!found) return null;
      code = found;
    }
    const n = pageForCode(index.firstCodes, code);
    if (n < 0) return null;
    return (await page(n)).find((item) => item.code === code && matchesIdentity(identity, item)) ?? null;
  };
}
