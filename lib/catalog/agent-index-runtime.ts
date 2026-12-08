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
import { createCatalogIndexCache } from "./agent-index-cache";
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

export function agentCatalogDeps(): AgentCatalogDeps {
  return {
    secrets: () => loadAgentSecrets(),
    replay: agentReplay,
    limiter: agentLimiter,
    now: () => new Date(),
    origin: () => process.env.M2_AGENT_CATALOG_ORIGIN,
    snapshot,
  };
}
