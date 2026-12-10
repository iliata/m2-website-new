/**
 * Каталожният индекс за агента „Сийка“ (docs/AGENT_CONTRACT.md §5.7, M3):
 *
 *   GET /api/agent/v1/catalog/index[?limit=&cursor=]     код, старо id, име, адрес, категории, серия, видимост
 *
 * Само четене. Правилата са същите като при адресите за запитванията (lib/inquiries/agent-http.ts): заявката е
 * подписана с ключа за теглене („pull“), подписът се проверява върху адреса точно както е дошъл (затова функцията се
 * вика от proxy.ts), същият подпис не минава втори път, ограничението по адрес е общо и кодовете за грешка са тези от
 * §5.4. Нов код няма: изтекъл курсор е `400 bad_request` с `fields: { cursor: "expired" }`.
 *
 * Без Next и без „server-only“: работи с обикновен `Request` и зависимостите идват отвън, за да се тества цялата.
 * Редът на проверките: метод → ограничение по адрес → размер → ключове → подпис → повторение → заявка → каталог.
 */
import { replayExpiry, type ReplayStore } from "@/lib/agent-auth/replay";
import { verifyAgentRequest, type AcceptedAgentSecrets } from "@/lib/agent-auth/signing";
import { agentAuthCode, agentFail, agentMaxBodyBytes } from "@/lib/inquiries/agent-http";
import { clientIp, type RateLimiter } from "@/lib/inquiries/rate-limit";
import { catalogETag, catalogIndexResponse, catalogOrigin, matchesCatalogETag, parseCatalogIdentity, parseCatalogQuery, uniqueCatalogItem,
  type AgentCatalogItem, type CatalogIdentity, type CatalogQuery, type CatalogSnapshot } from "./agent-index";
import type { AgentIndexAnswer } from "./agent-index-shards";

export const agentCatalogIndexPath = "/api/agent/v1/catalog/index";
export const agentCatalogProductPath = "/api/agent/v1/catalog/product";

export interface AgentCatalogDeps {
  /** чете ключовете; хвърля, когато липсват или са невалидни (тогава всичко се отказва) */
  secrets: () => AcceptedAgentSecrets;
  replay: ReplayStore;
  limiter: RateLimiter;
  now: () => Date;
  /** публичният адрес на сайта от `M2_AGENT_CATALOG_ORIGIN`: само схема и хост */
  origin: () => string | undefined;
  /** сметнатият индекс за този адрес; идва от кеша (agent-index-cache.ts) */
  snapshot: (origin: string) => Promise<CatalogSnapshot>;
  /**
   * Готовият отговор от индекса на парчета (agent-index-shards.ts, Cloudflare Workers). Когато е даден, `snapshot`
   * не се вика: целият индекс не се смята и не се държи в паметта.
   */
  respond?: (origin: string, query: CatalogQuery) => Promise<AgentIndexAnswer>;
  lookup?: (identity: CatalogIdentity, origin: string) => Promise<AgentCatalogItem | null | "not_configured">;
}

/** Успешният отговор се пази от агента по ETag; винаги се пита сайтът, затова `no-cache`, не `no-store` */
const revalidate = { "Cache-Control": "private, no-cache" } as const;

export async function serveAgentCatalogIndex(request: Request, deps: AgentCatalogDeps): Promise<Response> {
  try {
    return await serve(request, deps);
  } catch {
    // вътрешните подробности не излизат навън и не се пишат в отговора
    return agentFail(500, "internal");
  }
}

async function serve(request: Request, deps: AgentCatalogDeps): Promise<Response> {
  // пътят и заявката точно както са дошли (без схемата и хоста): върху тях е подписът
  const target = request.url.replace(/^https?:\/\/[^/]+/i, "") || "/";
  const mark = target.indexOf("?");
  const pathname = mark === -1 ? target : target.slice(0, mark);
  const query = mark === -1 ? "" : target.slice(mark + 1);
  const method = request.method.toUpperCase();

  const isLookup = pathname === agentCatalogProductPath;
  if ((pathname === agentCatalogIndexPath || isLookup) && method !== "GET") return agentFail(405, "method_not_allowed", {}, { Allow: "GET" });

  const now = deps.now();
  const rate = await deps.limiter.hit(`agent:${clientIp(request.headers)}`, now);
  if (!rate.ok) return agentFail(429, "rate_limited", {}, { "Retry-After": String(rate.retryAfterSec) });

  // размерът се гледа преди четенето, за да не се чете голямо тяло от неподписан изпращач
  const announced = request.headers.get("content-length");
  if (announced !== null && (!/^[0-9]{1,9}$/.test(announced) || Number(announced) > agentMaxBodyBytes)) return agentFail(413, "too_large");
  const body = new Uint8Array(await request.arrayBuffer());
  if (body.byteLength > agentMaxBodyBytes) return agentFail(413, "too_large");

  let secrets: AcceptedAgentSecrets;
  try {
    secrets = deps.secrets();
  } catch {
    return agentFail(503, "not_configured");
  }

  const nowSec = Math.floor(now.getTime() / 1000);
  // само ключът за теглене: с ключа за изпращане подписът не съвпада и отговорът е същият като за грешен подпис
  const auth = verifyAgentRequest({ method, path: target, headers: request.headers, body }, "pull", secrets, nowSec);
  if (!auth.ok) return agentFail(401, agentAuthCode[auth.error]);
  // GET не носи тяло. Сървърът може да го изпусне, затова обявено тяло се отказва, вместо да се брои за празно.
  if ((announced !== null && announced !== "0") || request.headers.has("transfer-encoding")) return agentFail(401, "invalid_signature");

  const timestamp = Number(request.headers.get("x-timestamp"));
  const signature = request.headers.get("x-signature") ?? "";
  if (!(await deps.replay.remember(auth.keyId, signature, replayExpiry(timestamp), nowSec))) return agentFail(401, "replayed");

  if (pathname !== agentCatalogIndexPath && !isLookup) return agentFail(404, "not_found");
  if (isLookup) return serveProductLookup(request, deps, new URLSearchParams(query));
  const parsed = parseCatalogQuery(new URLSearchParams(query));
  if (!parsed) return agentFail(400, "bad_request", { fields: { query: "invalid" } });

  const origin = catalogOrigin(deps.origin());
  if (!origin) return agentFail(503, "not_configured");

  let result: AgentIndexAnswer;
  try {
    result = deps.respond ? await deps.respond(origin, parsed) : catalogIndexResponse(await deps.snapshot(origin), parsed);
  } catch {
    // каталогът не се чете или в него има повторен или празен код: агентът опитва пак по-късно
    return agentFail(503, "storage_unavailable");
  }

  // индексът е сметнат за друг адрес на сайта от настроения
  if ("error" in result && result.error === "not_configured") return agentFail(503, "not_configured");
  if ("error" in result) return agentFail(400, "bad_request", { fields: { cursor: result.error === "cursor_expired" ? "expired" : "invalid" } });
  return catalogResponse(request, result.body, result.etag);
}

async function serveProductLookup(request: Request, deps: AgentCatalogDeps, query: URLSearchParams): Promise<Response> {
  const identity = parseCatalogIdentity(query);
  if (!identity) return agentFail(400, "bad_request", { fields: { query: "invalid" } });
  const origin = catalogOrigin(deps.origin());
  if (!origin) return agentFail(503, "not_configured");
  let item;
  try {
    item = deps.lookup ? await deps.lookup(identity, origin) : uniqueCatalogItem((await deps.snapshot(origin)).items, identity);
  } catch {
    return agentFail(503, "storage_unavailable");
  }
  if (item === "not_configured") return agentFail(503, "not_configured");
  if (!item) return agentFail(404, "not_found");
  const body = JSON.stringify(item);
  return catalogResponse(request, body, catalogETag(body));
}

function catalogResponse(request: Request, body: string, etag: string): Response {
  const headers = { ...revalidate, ETag: etag };
  if (matchesCatalogETag(request.headers.get("if-none-match"), etag)) return new Response(null, { status: 304, headers });
  return new Response(body, { status: 200, headers: { ...headers, "Content-Type": "application/json; charset=utf-8" } });
}
