/**
 * Адресите на агента „Сийка“ за запитванията (docs/AGENT_CONTRACT.md §5, M2 от .scratch/agent-integration/spec.md):
 *
 *   GET  /api/agent/v1/inquiries?cursor=&limit=     нови и променени запитвания след курсора
 *   POST /api/agent/v1/inquiries/{id}/status        смяна на статуса
 *
 * Агентът винаги започва заявката; сайтът не вика никого. Всяка заявка е подписана с ключа за теглене („pull“):
 * ключът за изпращане („push“) тук не важи. Подписът се проверява върху пътя и заявката ТОЧНО както са дошли и
 * върху суровите байтове на тялото, затова функцията се вика от proxy.ts, преди Next да пренареди адреса.
 *
 * Без Next и без „server-only“: работи с обикновен `Request` и зависимостите идват отвън, за да се тества цялата.
 * Редът на проверките: метод → ограничение по адрес → размер → ключове → подпис → повторение → хранилище → работа.
 * Отказ преди подписа не казва нищо за запитванията: дали дадено id съществува, научава само подписан агент.
 */
import type { AcceptedAgentSecrets } from "@/lib/agent-auth/signing";
import { verifyAgentRequest, type AgentAuthError } from "@/lib/agent-auth/signing";
import { replayExpiry, type ReplayStore } from "@/lib/agent-auth/replay";
import { toAgentInquiry } from "./agent-view";
import { clientIp, type RateLimiter } from "./rate-limit";
import { InvalidCursorError, type InquiryStore } from "./store";
import { inquiryStatuses, type InquiryStatus } from "./types";

export const agentInquiriesPath = "/api/agent/v1/inquiries";
/** най-много толкова байта в тялото на смяна на статус */
export const agentMaxBodyBytes = 4096;
/** ограничението по адрес за адресите на агента: заявки на минута */
export const agentRate = { limit: 120, windowMs: 60_000 } as const;

/** Кодовете за грешка са част от договора: не се преименуват в рамките на v1 */
export type AgentErrorCode =
  | "missing_signature"
  | "malformed_timestamp"
  | "stale_timestamp"
  | "future_timestamp"
  | "invalid_signature"
  | "replayed"
  | "bad_request"
  | "not_found"
  | "method_not_allowed"
  | "illegal_transition"
  | "too_large"
  | "rate_limited"
  | "not_configured"
  | "storage_unavailable"
  | "internal";

export interface AgentHttpDeps {
  /** чете ключовете; хвърля, когато липсват или са невалидни (тогава всичко се отказва) */
  secrets: () => AcceptedAgentSecrets;
  /** null → няма хранилище (продукционна сборка, докато няма база) */
  store: InquiryStore | null;
  replay: ReplayStore;
  limiter: RateLimiter;
  now: () => Date;
}

const noStore = { "Cache-Control": "no-store" } as const;

function fail(status: number, error: AgentErrorCode, extra: Record<string, unknown> = {}, headers: Record<string, string> = {}) {
  return Response.json({ error, ...extra }, { status, headers: { ...noStore, ...headers } });
}

const ok = (body: unknown) => Response.json(body, { status: 200, headers: noStore });

/** Причината от проверката на подписа → код от договора. Непознат ключ и грешен подпис са един и същ отговор. */
const authCode: Record<AgentAuthError, AgentErrorCode> = {
  missing_header: "missing_signature",
  malformed_timestamp: "malformed_timestamp",
  stale: "stale_timestamp",
  future: "future_timestamp",
  unknown_key: "invalid_signature",
  bad_signature: "invalid_signature",
};

/** Общите части на отговорите за другите адреси на агента (lib/agent-status/http.ts) */
export { fail as agentFail, ok as agentOk, authCode as agentAuthCode };

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** Номерът на офертата в Bizzio и статусите, с които може да дойде: същите правила важат и за панела */
export const offerNumberPattern = /^[A-Za-z0-9][A-Za-z0-9 ./_#-]{0,63}$/;
export const offerStatuses: readonly InquiryStatus[] = ["offer_created", "converted", "closed"];

type Route = { kind: "list" } | { kind: "status"; id: string } | { kind: "unknown" };

function routeOf(pathname: string): Route {
  if (pathname === agentInquiriesPath) return { kind: "list" };
  const m = /^\/api\/agent\/v1\/inquiries\/([^/]+)\/status$/.exec(pathname);
  return m ? { kind: "status", id: m[1] } : { kind: "unknown" };
}

/** `cursor` и `limit`, всяко най-много веднъж; друго не се приема */
function parseListQuery(query: string): { cursor: string | null; limit: number | undefined } | null {
  const params = new URLSearchParams(query);
  let cursor: string | null = null;
  let limit: number | undefined;
  const seen = new Set<string>();
  for (const [name, value] of params) {
    if (seen.has(name)) return null;
    seen.add(name);
    if (name === "cursor") cursor = value === "" ? null : value;
    else if (name === "limit") {
      if (!/^[1-9][0-9]{0,2}$/.test(value) || Number(value) > 200) return null;
      limit = Number(value);
    } else return null;
  }
  return { cursor, limit };
}

type StatusBody = { status: InquiryStatus; bizzioOfferNumber?: string; note?: string };

/** Връща тялото или кои полета са грешни (`invalid` или `notAllowed`) */
function parseStatusBody(bytes: Uint8Array): StatusBody | { fields: Record<string, string> } {
  let raw: unknown;
  try {
    raw = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch {
    return { fields: { body: "invalid" } };
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return { fields: { body: "invalid" } };
  const { status, bizzioOfferNumber, note } = raw as Record<string, unknown>;
  const fields: Record<string, string> = {};
  if (typeof status !== "string" || !(inquiryStatuses as readonly string[]).includes(status)) fields.status = "invalid";
  if (bizzioOfferNumber !== undefined) {
    if (typeof bizzioOfferNumber !== "string" || !offerNumberPattern.test(bizzioOfferNumber)) fields.bizzioOfferNumber = "invalid";
    else if (!fields.status && !offerStatuses.includes(status as InquiryStatus)) fields.bizzioOfferNumber = "notAllowed";
  }
  if (note !== undefined && (typeof note !== "string" || note.length > 200)) fields.note = "invalid";
  if (Object.keys(fields).length) return { fields };
  return {
    status: status as InquiryStatus,
    ...(typeof bizzioOfferNumber === "string" ? { bizzioOfferNumber } : {}),
    ...(typeof note === "string" && note.trim() ? { note: note.trim() } : {}),
  };
}

export async function serveAgentInquiries(request: Request, deps: AgentHttpDeps): Promise<Response> {
  try {
    return await serve(request, deps);
  } catch {
    // вътрешните подробности не излизат навън и не се пишат в отговора
    return fail(500, "internal");
  }
}

async function serve(request: Request, deps: AgentHttpDeps): Promise<Response> {
  // пътят и заявката точно както са дошли (без схемата и хоста): върху тях е подписът
  const target = request.url.replace(/^https?:\/\/[^/]+/i, "") || "/";
  const mark = target.indexOf("?");
  const pathname = mark === -1 ? target : target.slice(0, mark);
  const query = mark === -1 ? "" : target.slice(mark + 1);
  const route = routeOf(pathname);
  const method = request.method.toUpperCase();

  if (route.kind === "list" && method !== "GET") return fail(405, "method_not_allowed", {}, { Allow: "GET" });
  if (route.kind === "status" && method !== "POST") return fail(405, "method_not_allowed", {}, { Allow: "POST" });

  const now = deps.now();
  const rate = await deps.limiter.hit(`agent:${clientIp(request.headers)}`, now);
  if (!rate.ok) return fail(429, "rate_limited", {}, { "Retry-After": String(rate.retryAfterSec) });

  // размерът се гледа преди четенето, за да не се чете голямо тяло от неподписан изпращач
  const announced = request.headers.get("content-length");
  if (announced !== null && (!/^[0-9]{1,9}$/.test(announced) || Number(announced) > agentMaxBodyBytes)) return fail(413, "too_large");
  const body = new Uint8Array(await request.arrayBuffer());
  if (body.byteLength > agentMaxBodyBytes) return fail(413, "too_large");

  let secrets: AcceptedAgentSecrets;
  try {
    secrets = deps.secrets();
  } catch {
    // без ключове нищо не минава (и в продукция, и при разработка)
    return fail(503, "not_configured");
  }

  const nowSec = Math.floor(now.getTime() / 1000);
  const auth = verifyAgentRequest({ method, path: target, headers: request.headers, body }, "pull", secrets, nowSec);
  if (!auth.ok) return fail(401, authCode[auth.error]);
  // GET не носи тяло. Сървърът може да го изпусне, затова обявено тяло се отказва, вместо да се брои за празно.
  if (method === "GET" && ((announced !== null && announced !== "0") || request.headers.has("transfer-encoding"))) {
    return fail(401, "invalid_signature");
  }

  const timestamp = Number(request.headers.get("x-timestamp"));
  const signature = request.headers.get("x-signature") ?? "";
  if (!(await deps.replay.remember(auth.keyId, signature, replayExpiry(timestamp), nowSec))) return fail(401, "replayed");

  if (route.kind === "unknown") return fail(404, "not_found");
  if (!deps.store) return fail(503, "storage_unavailable");

  if (route.kind === "list") {
    const parsed = parseListQuery(query);
    if (!parsed) return fail(400, "bad_request", { fields: { query: "invalid" } });
    try {
      const page = await deps.store.list({ cursor: parsed.cursor, limit: parsed.limit });
      return ok({ items: page.items.map(toAgentInquiry), cursor: page.cursor, hasMore: page.hasMore });
    } catch (e) {
      if (e instanceof InvalidCursorError) return fail(400, "bad_request", { fields: { cursor: "invalid" } });
      throw e;
    }
  }

  if (query !== "") return fail(400, "bad_request", { fields: { query: "invalid" } });
  if (!uuid.test(route.id)) return fail(404, "not_found");
  const parsed = parseStatusBody(body);
  if ("fields" in parsed) return fail(400, "bad_request", { fields: parsed.fields });

  const result = await deps.store.updateStatus(route.id, parsed.status, {
    actor: "agent",
    ...(parsed.bizzioOfferNumber ? { bizzioOfferNumber: parsed.bizzioOfferNumber } : {}),
    ...(parsed.note ? { note: parsed.note } : {}),
  });
  if (!result.ok) {
    if (result.reason === "not_found") return fail(404, "not_found");
    return fail(409, "illegal_transition", { from: result.from, to: result.to });
  }
  return ok({ changed: result.changed, inquiry: toAgentInquiry(result.inquiry) });
}
