/**
 * Rate limiting on Cloudflare D1 (table `rate_limits`, migrations/0001_init.sql). Implements `RateLimiter`
 * (lib/inquiries/rate-limit.ts): shared by every Worker instance, which the in-memory limiter cannot be.
 *
 * Fixed window: time is cut into windows of `windowMs` and each key has one counter per window. A hit is ONE
 * statement that adds one to the counter and returns it, so concurrent hits cannot both read the same count.
 * (The in-memory limiter slides its window; a fixed one can let up to twice the limit through across a window
 * boundary. The limit, the window length and the keys are the same.)
 *
 * `scope` keeps the limiters apart in the shared table: the same client address is counted separately for the
 * public form and for the agent addresses.
 */
import type { RateDecision, RateLimiter } from "@/lib/inquiries/rate-limit";
import type { D1Database } from "./d1";

/** how many expired counters one hit removes at most */
const CLEANUP_BATCH = 50;

export interface D1RateLimit {
  scope: string;
  limit: number;
  windowMs: number;
}

export function createD1RateLimiter(db: D1Database, { scope, limit, windowMs }: D1RateLimit): RateLimiter {
  return {
    async hit(key, now): Promise<RateDecision> {
      const t = now.getTime();
      const windowStart = Math.floor(t / windowMs) * windowMs;
      const windowEnd = windowStart + windowMs;
      const [counted] = await db.batch<{ count: number }>([
        db
          .prepare(
            `INSERT INTO rate_limits (key, window_start, count, expires_at) VALUES (?1, ?2, 1, ?3)
             ON CONFLICT (key, window_start) DO UPDATE SET count = count + 1
             RETURNING count`,
          )
          .bind(`${scope}|${key}`, windowStart, windowEnd),
        // cheap and bounded: a few finished windows per hit, found through the index on expires_at
        db.prepare("DELETE FROM rate_limits WHERE rowid IN (SELECT rowid FROM rate_limits WHERE expires_at <= ?1 LIMIT ?2)").bind(t, CLEANUP_BATCH),
      ]);
      const count = counted.results[0]?.count ?? 1;
      return count <= limit ? { ok: true, retryAfterSec: 0 } : { ok: false, retryAfterSec: Math.max(1, Math.ceil((windowEnd - t) / 1000)) };
    },
  };
}
