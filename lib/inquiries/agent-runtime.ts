/**
 * Зависимостите на адресите на агента за работещия сайт (agent-http.ts). Вика се от proxy.ts, затова тук няма
 * каталог и няма React: само ключовете, хранилището на запитванията, защитата от повторение и ограничението.
 *
 * - Ключовете са от променливите на средата (`.env.example`, lib/agent-auth/config.ts). Липсват ли, всяка заявка
 *   се отказва с 503 `not_configured`, и в продукция, и при разработка.
 * - Хранилището е същият файл за разработка, в който пише приемането (runtime.ts). В продукционна сборка няма
 *   хранилище, докато не се реши къде е базата: тогава подписан агент получава 503 `storage_unavailable`.
 * - Защитата от повторение и ограничението са в паметта на процеса. На живо трябват общи (базата или Cloudflare),
 *   зад същите два интерфейса.
 */
import { loadAgentSecrets } from "@/lib/agent-auth/config";
import { createMemoryReplayStore } from "@/lib/agent-auth/replay";
import { agentRate, type AgentHttpDeps } from "./agent-http";
import { createLocalInquiryStore } from "./local-store";
import { createMemoryRateLimiter } from "./rate-limit";
import type { InquiryStore } from "./store";

const replay = createMemoryReplayStore();
const limiter = createMemoryRateLimiter(agentRate);
/** Едни и същи за всички адреси на агента: подпис, приет на един адрес, не минава втори път и на друг */
export const agentReplay = replay;
export const agentLimiter = limiter;
let local: InquiryStore | undefined;

/** Хранилището на запитванията без каталога: за proxy.ts и за панела. null → продукционна сборка без база */
export function inquiryStoreOrNull(): InquiryStore | null {
  return process.env.NODE_ENV === "production" ? null : (local ??= createLocalInquiryStore());
}

export function agentHttpDeps(): AgentHttpDeps {
  return {
    secrets: () => loadAgentSecrets(),
    store: inquiryStoreOrNull(),
    replay,
    limiter,
    now: () => new Date(),
  };
}
