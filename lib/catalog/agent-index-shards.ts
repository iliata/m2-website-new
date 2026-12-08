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
import { createHash } from "node:crypto";
import type { DataReader } from "@/lib/storage/data-files";
import { catalogIndexItems, catalogSnapshot, type AgentCatalogItem, type CatalogQuery } from "./agent-index";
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

const file = {
  meta: "agent-index/meta.json",
  full: "agent-index/full.json",
  page: (n: number) => `agent-index/p${n}.json`,
};

export function buildAgentIndexShards(categories: Category[], series: Series[], published: PublishedSiteData, origin: string): Map<string, string> {
  const snapshot = catalogSnapshot(catalogIndexItems(categories, series, published, origin));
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
  return files;
}

export type AgentIndexAnswer = { body: string; etag: string } | { error: "cursor_invalid" | "cursor_expired" | "not_configured" };

/** ETag на страница: sha256 на тялото, както в agent-index.ts */
const pageEtag = (body: string) => `W/"${createHash("sha256").update(body).digest("hex")}"`;

/** същото сравнение като при подреждането на индекса (по кодови единици) */
const before = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export function createShardedAgentIndex(read: DataReader): (origin: string, query: CatalogQuery) => Promise<AgentIndexAnswer> {
  let held: Promise<AgentIndexMeta> | null = null;
  const need = async (name: string) => {
    const text = await read(name);
    if (text === null) throw new Error(`Agent catalog index is missing: ${name}`);
    return text;
  };
  const meta = () =>
    (held ??= need(file.meta)
      .then((text) => JSON.parse(text) as AgentIndexMeta)
      .catch((error) => {
        held = null;
        throw error;
      }));
  const page = async (n: number) => JSON.parse(await need(file.page(n))) as AgentCatalogItem[];

  return async (origin, query) => {
    const { origin: built, total, revision, etag, firstCodes } = await meta();
    if (built !== origin) return { error: "not_configured" };
    if (query.limit === null) return { body: await need(file.full), etag };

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
      let low = 0;
      let high = firstCodes.length - 1;
      let found = -1;
      while (low <= high) {
        const middle = (low + high) >> 1;
        if (before(firstCodes[middle], lastCode) <= 0) {
          found = middle;
          low = middle + 1;
        } else high = middle - 1;
      }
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
    return { body, etag: pageEtag(body) };
  };
}
