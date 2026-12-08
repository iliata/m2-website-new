/**
 * Границата към хранилището на състоянието на агента (спецификацията, D6 и R4). Сега я изпълнява само файлът за
 * разработка (local-store.ts). Изпълнението за истинския сайт чака решението за хостинг и база; тогава изпълнява
 * същите три метода (в базата: една таблица със снимките и чистене по `received_at`).
 *
 * Пази се последната снимка и кратка история. Срокът на историята е ВРЕМЕНЕН (7 дни), докато собственикът го потвърди.
 */
import type { AgentStatusSnapshot } from "./types";

/** ВРЕМЕННО: колко дни история се пазят */
export const agentStatusRetentionDays = 7;
/** таван на броя снимки, за да не расте хранилището при твърде чести изпращания (на 5 минути за 7 дни са 2016) */
export const agentStatusHistoryMax = 2500;

export interface AgentStatusStore {
  /** "local" (файл на диска) или името на базата */
  kind: string;
  /** записва снимката като последна и маха от историята по-старите от срока */
  record(snapshot: AgentStatusSnapshot): Promise<void>;
  /** последната приета снимка; `null` → агентът още не се е свързвал */
  latest(): Promise<AgentStatusSnapshot | null>;
  /** историята, най-новите първи (включва и последната) */
  history(limit?: number): Promise<AgentStatusSnapshot[]>;
}

/** Историята след добавяне на нова снимка: по време нагоре, без по-старите от срока и без излишъка над тавана */
export function appendSnapshot(history: AgentStatusSnapshot[], snapshot: AgentStatusSnapshot, days = agentStatusRetentionDays, max = agentStatusHistoryMax): AgentStatusSnapshot[] {
  const since = Date.parse(snapshot.receivedAt) - days * 86_400_000;
  const kept = [...history, snapshot].filter((s) => Date.parse(s.receivedAt) >= since).sort((a, b) => a.receivedAt.localeCompare(b.receivedAt));
  return kept.slice(-max);
}

/* ───────────────────────── Как изглежда състоянието в панела ───────────────────────── */

/** ВРЕМЕННО: след толкова минути без снимка агентът се показва като „не се обажда“ */
export const agentOfflineMinutesDefault = 30;

export function agentOfflineMinutes(env: Readonly<Record<string, string | undefined>> = process.env): number {
  const n = Number(env.M2_AGENT_OFFLINE_MINUTES);
  return Number.isFinite(n) && n >= 1 && n <= 10_080 ? Math.floor(n) : agentOfflineMinutesDefault;
}

/**
 * - `never`: още няма нито една снимка;
 * - `offline`: последната снимка е по-стара от прага;
 * - `unwell`: агентът се обажда, но сам съобщава, че не работи нормално (`alive: false`);
 * - `online`: обажда се и работи.
 */
export type AgentHealth = "never" | "offline" | "unwell" | "online";

export interface AgentHealthView {
  health: AgentHealth;
  /** минути от последната снимка; `null`, когато няма снимка */
  minutesSince: number | null;
  /** задачите с резултат `failed` от последната снимка */
  failedJobs: string[];
}

export function agentHealth(latest: AgentStatusSnapshot | null, now: Date, offlineMinutes = agentOfflineMinutesDefault): AgentHealthView {
  if (!latest) return { health: "never", minutesSince: null, failedJobs: [] };
  const minutesSince = Math.max(0, Math.floor((now.getTime() - Date.parse(latest.receivedAt)) / 60_000));
  const failedJobs = latest.jobs.filter((j) => j.result === "failed").map((j) => j.name);
  const health: AgentHealth = minutesSince >= offlineMinutes ? "offline" : latest.alive ? "online" : "unwell";
  return { health, minutesSince, failedJobs };
}
