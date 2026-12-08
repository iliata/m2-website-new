/**
 * The agent status store on D1: the same expectations as for the development file store (status.test.ts), on the
 * real schema from migrations/ over in-memory SQLite (lib/storage/sqlite-d1.ts). Made-up data; the keys are test
 * strings, not secrets.
 */
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { signAgentRequest, type AcceptedAgentSecrets, type AgentKey } from "@/lib/agent-auth/signing";
import { createD1RateLimiter } from "@/lib/storage/d1-rate-limit";
import { createD1ReplayStore } from "@/lib/storage/d1-replay";
import { createSqliteD1 } from "@/lib/storage/sqlite-d1";
import { createD1AgentStatusStore } from "./d1-store";
import { agentStatusPath, serveAgentStatus, type AgentStatusDeps } from "./http";
import { createLocalAgentStatusStore } from "./local-store";
import { getAgentStatusStore } from "./runtime";
import type { AgentStatusStore } from "./store";
import type { AgentStatusSnapshot } from "./types";

const pushKey: AgentKey = { id: "push-test-current", secret: "TEST-ONLY-NOT-A-SECRET-push-current" };
const secrets: AcceptedAgentSecrets = { pull: [{ id: "pull-test-current", secret: "TEST-ONLY-NOT-A-SECRET-pull-current" }], push: [pushKey] };
const NOW = new Date("2026-12-08T10:00:00.000Z");
const nowSec = Math.floor(NOW.getTime() / 1000);
const enc = new TextEncoder();

const snap = (receivedAt: string, extra: Partial<AgentStatusSnapshot> = {}): AgentStatusSnapshot => ({
  agentVersion: "1.4.2",
  alive: true,
  lastBackupAt: "2026-12-08T03:00:00Z",
  dailyModelSpend: { amount: 1.25, currency: "USD" },
  errorsSinceLastSnapshot: 0,
  errorCodes: ["bizzio_timeout"],
  jobs: [
    { name: "inquiry_poll", lastRunAt: "2026-12-08T09:55:00Z", result: "ok" },
    { name: "backup", lastRunAt: null, result: "failed", errorCode: "disk_full" },
  ],
  receivedAt,
  keyId: pushKey.id,
  ...extra,
});

const tempFile = () => path.join(mkdtempSync(path.join(tmpdir(), "m2-agent-status-d1-")), "agent-status.json");

const backends: { name: string; make: () => AgentStatusStore }[] = [
  { name: "файлът за разработка", make: () => createLocalAgentStatusStore(tempFile()) },
  { name: "D1", make: () => createD1AgentStatusStore(createSqliteD1()) },
];

describe.each(backends)("хранилището за състоянието на агента ($name)", ({ make }) => {
  it("преди първата снимка няма нищо", async () => {
    const store = make();
    expect(await store.latest()).toBeNull();
    expect(await store.history()).toEqual([]);
  });

  it("снимката се връща точно както е записана; последната е най-новата, историята е от новите към старите", async () => {
    const store = make();
    const snapshots = [1, 2, 3].map((n) => snap(`2026-12-08T10:0${n}:00.000Z`, { errorsSinceLastSnapshot: n }));
    for (const s of snapshots) await store.record(s);
    expect(await store.latest()).toEqual(snapshots[2]);
    expect(await store.history()).toEqual([...snapshots].reverse());
    expect(await store.history(2)).toEqual([snapshots[2], snapshots[1]]);
    expect(await store.history(0)).toHaveLength(3);
  });

  it("снимките по-стари от 7 дни се махат при следващия запис; точно на 7 дни остава", async () => {
    const store = make();
    for (const at of ["2026-12-01T09:59:59.000Z", "2026-12-01T10:00:00.000Z", "2026-12-07T10:00:00.000Z"]) await store.record(snap(at));
    expect(await store.history()).toHaveLength(3);
    await store.record(snap("2026-12-08T10:00:00.000Z"));
    expect((await store.history()).map((s) => s.receivedAt)).toEqual(["2026-12-08T10:00:00.000Z", "2026-12-07T10:00:00.000Z", "2026-12-01T10:00:00.000Z"]);
  });
});

describe("D1: състоянието на агента", () => {
  afterEach(() => {
    delete (globalThis as Record<symbol, unknown>)[Symbol.for("__cloudflare-context__")];
    vi.unstubAllEnvs();
  });

  it("таванът на броя маха най-старите", async () => {
    const db = createSqliteD1();
    const store = createD1AgentStatusStore(db, 7, 3);
    for (let i = 0; i < 5; i++) await store.record(snap(`2026-12-08T09:0${i}:00.000Z`));
    await store.record(snap("2026-12-08T10:00:00.000Z"));
    expect((await store.history()).map((s) => s.receivedAt)).toEqual(["2026-12-08T10:00:00.000Z", "2026-12-08T09:04:00.000Z", "2026-12-08T09:03:00.000Z"]);
    expect((db.raw.prepare("SELECT COUNT(*) AS n FROM agent_status").get() as { n: number }).n).toBe(3);
  });

  it("запис 3 заявки към базата, четене 1", async () => {
    const db = createSqliteD1();
    const store = createD1AgentStatusStore(db);
    await store.record(snap("2026-12-08T10:00:00.000Z"));
    expect(db.takeQueryCount()).toBe(3);
    await store.latest();
    await store.history();
    expect(db.takeQueryCount()).toBe(2);
  });

  it("подписана снимка през адреса: записва се в D1; повторената заявка се отказва от базата", async () => {
    const db = createSqliteD1();
    const store = createD1AgentStatusStore(db);
    const deps: AgentStatusDeps = {
      secrets: () => secrets,
      store,
      replay: createD1ReplayStore(db),
      limiter: createD1RateLimiter(db, { scope: "agent", limit: 120, windowMs: 60_000 }),
      now: () => NOW,
    };
    const body = JSON.stringify({
      agentVersion: "1.4.2",
      alive: true,
      lastBackupAt: "2026-12-08T03:00:00Z",
      dailyModelSpend: { amount: 1.25, currency: "USD" },
      errorsSinceLastSnapshot: 2,
      jobs: [{ name: "inquiry_poll", lastRunAt: "2026-12-08T09:55:00Z", result: "ok" }],
    });
    const request = () =>
      new Request(`http://localhost:3000${agentStatusPath}`, {
        method: "POST",
        headers: { ...signAgentRequest({ method: "POST", path: agentStatusPath, body: enc.encode(body) }, pushKey, nowSec - 5), "x-forwarded-for": "203.0.113.5" },
        body,
      });
    db.takeQueryCount();
    const accepted = await serveAgentStatus(request(), deps);
    // ограничение 2 + повторение 2 + запис 3
    expect(db.takeQueryCount()).toBe(7);
    expect([accepted.status, await accepted.json()]).toEqual([200, { ok: true, receivedAt: NOW.toISOString() }]);
    expect(await store.latest()).toMatchObject({ errorsSinceLastSnapshot: 2, keyId: pushKey.id, receivedAt: NOW.toISOString() });
    const again = await serveAgentStatus(request(), deps);
    expect([again.status, await again.json()]).toEqual([401, { error: "replayed" }]);
    expect(await store.history()).toHaveLength(1);
  });

  it("работещият сайт: с връзка DB хранилището е D1; без нея е файлът, а в продукционна сборка няма хранилище", () => {
    vi.stubEnv("AGENT_STATUS_LOCAL_STORE", tempFile());
    expect(getAgentStatusStore()?.kind).toBe("local");
    vi.stubEnv("NODE_ENV", "production");
    expect(getAgentStatusStore()).toBeNull();
    (globalThis as Record<symbol, unknown>)[Symbol.for("__cloudflare-context__")] = { env: { DB: createSqliteD1() } };
    expect(getAgentStatusStore()?.kind).toBe("d1");
  });
});
