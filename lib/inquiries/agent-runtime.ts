/**
 * Зависимостите на адресите на агента за работещия сайт (agent-http.ts). Вика се от proxy.ts, затова тук няма
 * каталог и няма React: само ключовете, хранилището на запитванията, защитата от повторение и ограничението.
 *
 * - Ключовете са от променливите на средата (`.env.example`, lib/agent-auth/config.ts). Липсват ли, всяка заявка
 *   се отказва с 503 `not_configured`, и в продукция, и при разработка.
 * - Хранилището: на Cloudflare, когато има връзка с базата D1 (`DB`, lib/storage/d1.ts), е d1-store.ts. Без нея е
 *   същият файл за разработка, в който пише приемането (runtime.ts), а в продукционна сборка няма хранилище:
 *   тогава подписан агент получава 503 `storage_unavailable`.
 * - Защитата от повторение и ограничението: с D1 са в базата (общи за всички екземпляри на сайта), без нея са в
 *   паметта на процеса. И двете са зад същите два интерфейса.
 *
 * Връзката с D1 се търси при всяко извикване, не при зареждането на файла: тя съществува само докато се обслужва
 * заявка, а proxy.ts и адресите на сайта са отделни сборки.
 */
import { loadAgentSecrets } from "@/lib/agent-auth/config";
import { createMemoryReplayStore, type ReplayStore } from "@/lib/agent-auth/replay";
import { d1FromEnv } from "@/lib/storage/d1";
import { createD1RateLimiter } from "@/lib/storage/d1-rate-limit";
import { createD1ReplayStore } from "@/lib/storage/d1-replay";
import { agentRate, type AgentHttpDeps } from "./agent-http";
import { createD1InquiryStore } from "./d1-store";
import { createLocalInquiryStore } from "./local-store";
import { createMemoryRateLimiter, type RateLimiter } from "./rate-limit";
import type { InquiryStore } from "./store";

const memoryReplay = createMemoryReplayStore();
const memoryLimiter = createMemoryRateLimiter(agentRate);
const replay: ReplayStore = {
  remember(keyId, signature, expiresAt, now) {
    const db = d1FromEnv();
    return (db ? createD1ReplayStore(db) : memoryReplay).remember(keyId, signature, expiresAt, now);
  },
};
const limiter: RateLimiter = {
  hit(key, now) {
    const db = d1FromEnv();
    return (db ? createD1RateLimiter(db, { scope: "agent", ...agentRate }) : memoryLimiter).hit(key, now);
  },
};
/** Едни и същи за всички адреси на агента: подпис, приет на един адрес, не минава втори път и на друг */
export const agentReplay = replay;
export const agentLimiter = limiter;
let local: InquiryStore | undefined;

/** Хранилището на запитванията без каталога: за proxy.ts и за панела. null → продукционна сборка без база */
export function inquiryStoreOrNull(): InquiryStore | null {
  const db = d1FromEnv();
  if (db) return createD1InquiryStore(db);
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
