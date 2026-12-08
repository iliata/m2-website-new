/**
 * Адресът, на който агентът „Сийка“ изпраща състоянието си (docs/AGENT_CONTRACT.md §5.5, R4):
 *
 *   POST /api/agent/v1/status        една снимка: версия, жив ли е, архив, разход, грешки, планирани задачи
 *
 * Агентът започва заявката; сайтът не вика никого. Заявката е подписана с ключа за ИЗПРАЩАНЕ („push“): ключът за
 * теглене тук не важи. Подписът се проверява върху пътя точно както е дошъл и върху суровите байтове на тялото,
 * затова функцията се вика от proxy.ts. Защитата от повторение и ограничението по адрес са общи с адресите за
 * запитванията (lib/inquiries/agent-runtime.ts).
 *
 * Без Next и без „server-only“: работи с обикновен `Request` и зависимостите идват отвън, за да се тества цялата.
 * Редът на проверките е същият като при запитванията:
 * метод → ограничение по адрес → размер → ключове → подпис → повторение → заявка → хранилище → схема → запис.
 */
import { replayExpiry, type ReplayStore } from "@/lib/agent-auth/replay";
import { verifyAgentRequest, type AcceptedAgentSecrets } from "@/lib/agent-auth/signing";
import { agentAuthCode, agentFail, agentOk } from "@/lib/inquiries/agent-http";
import { clientIp, type RateLimiter } from "@/lib/inquiries/rate-limit";
import type { AgentStatusStore } from "./store";
import { agentStatusLimits, parseAgentStatus } from "./validate";

export const agentStatusPath = "/api/agent/v1/status";

export interface AgentStatusDeps {
  /** чете ключовете; хвърля, когато липсват или са невалидни (тогава всичко се отказва) */
  secrets: () => AcceptedAgentSecrets;
  /** null → няма хранилище (продукционна сборка, докато няма база) */
  store: AgentStatusStore | null;
  replay: ReplayStore;
  limiter: RateLimiter;
  now: () => Date;
}

export async function serveAgentStatus(request: Request, deps: AgentStatusDeps): Promise<Response> {
  try {
    return await serve(request, deps);
  } catch {
    // вътрешните подробности не излизат навън и не се пишат в отговора
    return agentFail(500, "internal");
  }
}

async function serve(request: Request, deps: AgentStatusDeps): Promise<Response> {
  const target = request.url.replace(/^https?:\/\/[^/]+/i, "") || "/";
  const mark = target.indexOf("?");
  const pathname = mark === -1 ? target : target.slice(0, mark);
  const query = mark === -1 ? "" : target.slice(mark + 1);
  const method = request.method.toUpperCase();

  if (pathname === agentStatusPath && method !== "POST") return agentFail(405, "method_not_allowed", {}, { Allow: "POST" });

  const now = deps.now();
  const rate = await deps.limiter.hit(`agent:${clientIp(request.headers)}`, now);
  if (!rate.ok) return agentFail(429, "rate_limited", {}, { "Retry-After": String(rate.retryAfterSec) });

  // размерът се гледа преди четенето, за да не се чете голямо тяло от неподписан изпращач
  const announced = request.headers.get("content-length");
  if (announced !== null && (!/^[0-9]{1,9}$/.test(announced) || Number(announced) > agentStatusLimits.bodyBytes)) return agentFail(413, "too_large");
  const body = new Uint8Array(await request.arrayBuffer());
  if (body.byteLength > agentStatusLimits.bodyBytes) return agentFail(413, "too_large");

  let secrets: AcceptedAgentSecrets;
  try {
    secrets = deps.secrets();
  } catch {
    return agentFail(503, "not_configured");
  }

  const nowSec = Math.floor(now.getTime() / 1000);
  // само ключът за изпращане: с ключа за теглене подписът не съвпада и отговорът е същият като за грешен подпис
  const auth = verifyAgentRequest({ method, path: target, headers: request.headers, body }, "push", secrets, nowSec);
  if (!auth.ok) return agentFail(401, agentAuthCode[auth.error]);

  const timestamp = Number(request.headers.get("x-timestamp"));
  const signature = request.headers.get("x-signature") ?? "";
  if (!(await deps.replay.remember(auth.keyId, signature, replayExpiry(timestamp), nowSec))) return agentFail(401, "replayed");

  if (pathname !== agentStatusPath) return agentFail(404, "not_found");
  if (query !== "") return agentFail(400, "bad_request", { fields: { query: "invalid" } });
  if (!deps.store) return agentFail(503, "storage_unavailable");

  const parsed = parseAgentStatus(body, now);
  if (!parsed.ok) return agentFail(400, "bad_request", { fields: parsed.fields });

  const receivedAt = now.toISOString();
  await deps.store.record({ ...parsed.report, receivedAt, keyId: auth.keyId });
  return agentOk({ ok: true, receivedAt });
}
