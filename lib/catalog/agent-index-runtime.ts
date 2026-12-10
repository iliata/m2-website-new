/**
 * Зависимостите на каталожния индекс за работещия сайт (agent-index-http.ts). Вика се от proxy.ts.
 *
 * - Ключовете, защитата от повторение и ограничението по адрес са същите като при адресите за запитванията
 *   (lib/inquiries/agent-runtime.ts): подпис, приет на един адрес, не минава втори път и на друг.
 * - Индексът се смята от целия източник (и скритите, и архивираните редове) и от публикуваното от панела, и се пази
 *   в паметта (agent-index-cache.ts). „Публикувай“ в панела го сменя.
 * - Адресът на сайта е от `M2_AGENT_CATALOG_ORIGIN` (`.env.example`). Без него отговорът е 503 `not_configured`.
 */
import "server-only";
import { loadAgentSecrets } from "@/lib/agent-auth/config";
import { agentLimiter, agentReplay } from "@/lib/inquiries/agent-runtime";
import { readDataFile, shardMode } from "@/lib/storage/data-files";
import { createCatalogIndexCache } from "./agent-index-cache";
import { catalogOrigin, priceExportDay, uniqueCatalogItem, type CatalogIdentity } from "./agent-index";
import { createShardedAgentIndex, createShardedCatalogLookup } from "./agent-index-shards";
import type { AgentCatalogDeps } from "./agent-index-http";
import { catalog, sourceCatalog } from "./index";

const snapshot = createCatalogIndexCache({
  async load() {
    const [categories, series, published] = await Promise.all([sourceCatalog.categories(), sourceCatalog.listSeries(), catalog.siteData()]);
    return { categories, series, published };
  },
  // това копие на каталога е в сборката на proxy.ts: след публикуване гледа файла веднага, без да чака 2-те секунди
  refresh: () => catalog.refresh(),
});

/** В Cloudflare Workers индексът е готов на парчета (`npm run shards`): не се смята от каталога при заявка */
const plain = {
  respond: createShardedAgentIndex(readDataFile),
  lookup: createShardedCatalogLookup(readDataFile),
};
const priced = {
  respond: createShardedAgentIndex(readDataFile, true),
  lookup: createShardedCatalogLookup(readDataFile, true),
};

/**
 * Product links also work on sites where the signed feed is disabled.
 * `hiddenToCategory`: an old-site link (/bg/item/…) to a product hidden in the panel goes to its category instead of
 * the 404 (the category page is the closest live page). Permanent /p/… links keep the 404 (AGENT_CONTRACT.md §5.8).
 */
export async function publicProductPath(identity: CatalogIdentity, hiddenToCategory = false): Promise<string | null> {
  let item;
  if (shardMode()) item = await plain.lookup(identity);
  else {
    const origin = catalogOrigin(process.env.M2_AGENT_CATALOG_ORIGIN) ?? "https://example.invalid";
    item = uniqueCatalogItem((await snapshot(origin)).items, identity);
  }
  if (!item || item === "not_configured") return null;
  const url = new URL(item.canonicalUrl);
  if (item.visibility === "public") return url.pathname + url.search;
  if (!hiddenToCategory || item.visibility !== "hidden") return null;
  // /<раздел>/<категория>/<серия> → /<раздел>/<категория>
  const parts = url.pathname.split("/").filter(Boolean);
  return parts.length === 3 ? `/${parts[0]}/${parts[1]}` : null;
}

export function agentCatalogDeps(): AgentCatalogDeps {
  const priceDay = priceExportDay();
  return {
    ...(shardMode() ? priceDay === undefined ? plain : priced : {}),
    secrets: () => loadAgentSecrets(),
    replay: agentReplay,
    limiter: agentLimiter,
    now: () => new Date(),
    origin: () => process.env.M2_AGENT_CATALOG_ORIGIN,
    snapshot: (origin) => snapshot(origin, priceDay),
  };
}
