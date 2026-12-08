/**
 * The agent status store on Cloudflare D1 (table `agent_status`, migrations/0001_init.sql). Same behaviour as the
 * development file store (local-store.ts): the latest snapshot and a short history, with the same retention
 * (`agentStatusRetentionDays`) and the same cap on the number of snapshots (`agentStatusHistoryMax`).
 *
 * No Node APIs and no "server-only": the module is also loaded from proxy.ts.
 */
import type { D1Database } from "@/lib/storage/d1";
import { agentStatusHistoryMax, agentStatusRetentionDays, type AgentStatusStore } from "./store";
import type { AgentStatusSnapshot } from "./types";

interface Row {
  snapshot: string;
}

const NEWEST_FIRST = "SELECT snapshot FROM agent_status ORDER BY received_at DESC, seq DESC LIMIT ?1";

export function createD1AgentStatusStore(db: D1Database, days = agentStatusRetentionDays, max = agentStatusHistoryMax): AgentStatusStore {
  return {
    kind: "d1",

    async record(snapshot) {
      const since = new Date(Date.parse(snapshot.receivedAt) - days * 86_400_000).toISOString();
      // one transaction: the new snapshot, then the two clean-ups (both walk an index, neither scans the table)
      await db.batch([
        db.prepare("INSERT INTO agent_status (received_at, key_id, snapshot) VALUES (?1, ?2, ?3)").bind(snapshot.receivedAt, snapshot.keyId, JSON.stringify(snapshot)),
        db.prepare("DELETE FROM agent_status WHERE received_at < ?1").bind(since),
        // the cap: `seq` only grows, so everything more than `max` behind the newest row is surplus
        db.prepare("DELETE FROM agent_status WHERE seq <= (SELECT MAX(seq) FROM agent_status) - ?1").bind(max),
      ]);
    },

    async latest() {
      const row = await db.prepare(NEWEST_FIRST).bind(1).first<Row>();
      return row ? (JSON.parse(row.snapshot) as AgentStatusSnapshot) : null;
    },

    async history(limit = 50) {
      const { results } = await db.prepare(NEWEST_FIRST).bind(Math.max(1, Math.min(500, Math.floor(limit) || 50))).all<Row>();
      return results.map((row) => JSON.parse(row.snapshot) as AgentStatusSnapshot);
    },
  };
}
