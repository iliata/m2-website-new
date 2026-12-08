/**
 * Replay protection for signed agent requests on Cloudflare D1 (table `agent_replay`, migrations/0001_init.sql).
 * Implements `ReplayStore` (lib/agent-auth/replay.ts): shared by every Worker instance, which the in-memory store
 * cannot be.
 *
 * Check and record are ONE statement: the insert succeeds for a new (key id, signature); for one that is already
 * there it only overwrites an expired entry. The statement returns a row exactly when the signature was accepted,
 * so of two identical concurrent requests only one passes.
 */
import type { ReplayStore } from "@/lib/agent-auth/replay";
import type { D1Database } from "./d1";

/** how many expired signatures one request removes at most */
const CLEANUP_BATCH = 50;

export function createD1ReplayStore(db: D1Database): ReplayStore {
  return {
    async remember(keyId, signature, expiresAt, now) {
      const [accepted] = await db.batch([
        db
          .prepare(
            `INSERT INTO agent_replay (key_id, signature, expires_at) VALUES (?1, ?2, ?3)
             ON CONFLICT (key_id, signature) DO UPDATE SET expires_at = excluded.expires_at WHERE agent_replay.expires_at < ?4
             RETURNING 1 AS accepted`,
          )
          .bind(keyId, signature, expiresAt, now),
        // cheap and bounded: a few expired rows per request, found through the index on expires_at
        db.prepare("DELETE FROM agent_replay WHERE rowid IN (SELECT rowid FROM agent_replay WHERE expires_at < ?1 LIMIT ?2)").bind(now, CLEANUP_BATCH),
      ]);
      return accepted.results.length > 0;
    },
  };
}
