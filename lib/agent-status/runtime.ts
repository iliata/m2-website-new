/**
 * Зависимостите на адреса за състоянието на агента за работещия сайт (http.ts) и четенето за панела.
 *
 * - Ключовете, защитата от повторение и ограничението са същите като при запитванията
 *   (lib/inquiries/agent-runtime.ts). Липсват ли ключове, всяка заявка се отказва с 503 `not_configured`.
 * - Хранилището: на Cloudflare, когато има връзка с базата D1 (`DB`, lib/storage/d1.ts), е d1-store.ts. Без нея е
 *   файл за разработка, а в продукционна сборка няма хранилище: тогава подписан агент получава 503
 *   `storage_unavailable`, а панелът така или иначе не се отваря. Връзката се търси при всяко извикване.
 *
 * Без „server-only“, защото се вика и от proxy.ts.
 */
import { loadAgentSecrets } from "@/lib/agent-auth/config";
import { agentLimiter, agentReplay } from "@/lib/inquiries/agent-runtime";
import { d1FromEnv } from "@/lib/storage/d1";
import { createD1AgentStatusStore } from "./d1-store";
import type { AgentStatusDeps } from "./http";
import { createLocalAgentStatusStore } from "./local-store";
import type { AgentStatusStore } from "./store";

let local: AgentStatusStore | undefined;

export function getAgentStatusStore(): AgentStatusStore | null {
  const db = d1FromEnv();
  if (db) return createD1AgentStatusStore(db);
  if (process.env.NODE_ENV === "production") return null;
  return (local ??= createLocalAgentStatusStore());
}

export function agentStatusDeps(): AgentStatusDeps {
  return {
    secrets: () => loadAgentSecrets(),
    store: getAgentStatusStore(),
    replay: agentReplay,
    limiter: agentLimiter,
    now: () => new Date(),
  };
}
