/**
 * Ограничение на броя запитвания от един адрес (IP). Зад интерфейс: сега е в паметта на процеса (за разработка и
 * за един сървър); при пускането на живо същият интерфейс се изпълнява от базата или от Cloudflare
 * (DECISIONS.md, Фаза 4 №9: Turnstile и ограничение по IP идват тогава).
 */
export interface RateDecision {
  ok: boolean;
  /** след колко секунди може пак; 0 при ok */
  retryAfterSec: number;
}

export interface RateLimiter {
  /** брои опита и казва минава ли */
  hit(key: string, now: Date): RateDecision | Promise<RateDecision>;
}

export const defaultRate = { limit: 10, windowMs: 10 * 60_000 } as const;

/** Плъзгащ прозорец в паметта: най-много `limit` опита за `windowMs` от един ключ */
export function createMemoryRateLimiter({ limit, windowMs }: { limit: number; windowMs: number } = defaultRate): RateLimiter {
  const hits = new Map<string, number[]>();
  return {
    hit(key, now) {
      const t = now.getTime();
      const recent = (hits.get(key) ?? []).filter((at) => t - at < windowMs);
      if (recent.length >= limit) {
        hits.set(key, recent);
        return { ok: false, retryAfterSec: Math.max(1, Math.ceil((recent[0] + windowMs - t) / 1000)) };
      }
      recent.push(t);
      hits.set(key, recent);
      // паметта не расте без край: старите ключове се махат, щом станат много
      if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((at) => t - at < windowMs)) hits.delete(k);
      return { ok: true, retryAfterSec: 0 };
    },
  };
}

/** Адресът на клиента от заглавията на заявката; без тях всички делят един ключ */
export function clientIp(headers: Headers): string {
  const forwarded = headers.get("cf-connecting-ip") ?? headers.get("x-real-ip") ?? headers.get("x-forwarded-for")?.split(",")[0];
  return forwarded?.trim() || "unknown";
}
