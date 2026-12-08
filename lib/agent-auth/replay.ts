/**
 * Защита от повторно изпращане на подписана заявка (ADMIN_PLAN.md §3.7, docs/AGENT_CONTRACT.md §6).
 *
 * Подписът важи ±300 s. В този прозорец същата заявка (същият ключ и същият подпис) се приема само веднъж: вторият
 * път се отказва. Зад интерфейс е, защото на живо трябва общо хранилище за всички сървъри (базата или Cloudflare);
 * тук е само изпълнението в паметта на процеса, за разработка, тестове и един сървър.
 */
import { agentClockSkewSeconds } from "./signing";

export interface ReplayStore {
  /**
   * Запомня подписа до `expiresAt` (Unix секунди). Връща `false`, ако вече е виждан и още не е изтекъл.
   * Проверката и записът са едно действие: при две едновременни еднакви заявки минава само едната.
   */
  remember(keyId: string, signature: string, expiresAt: number, now: number): boolean | Promise<boolean>;
}

/** Докога трябва да се помни подпис с това време: след това заявката така или иначе е „stale“ */
export const replayExpiry = (timestamp: number) => timestamp + agentClockSkewSeconds + 1;

/** В паметта на процеса. Изтеклите подписи се махат при всяко запомняне, щом станат много. */
export function createMemoryReplayStore(maxEntries = 20_000): ReplayStore {
  const seen = new Map<string, number>();
  return {
    remember(keyId, signature, expiresAt, now) {
      const key = `${keyId}:${signature}`;
      const until = seen.get(key);
      if (until !== undefined && until >= now) return false;
      if (seen.size >= maxEntries) for (const [k, t] of seen) if (t < now) seen.delete(k);
      // и след чистенето е пълно: отказваме, вместо да забравим подпис, който още важи
      if (seen.size >= maxEntries) return false;
      seen.set(key, expiresAt);
      return true;
    },
  };
}
