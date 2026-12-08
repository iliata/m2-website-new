/**
 * Тестове по договора за състоянието на агента (docs/AGENT_CONTRACT.md §5.5; критериите за приемане на M4).
 * Данните са измислени; ключовете са тестови низове, не тайни.
 */
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createMemoryReplayStore } from "@/lib/agent-auth/replay";
import { signAgentRequest, type AcceptedAgentSecrets, type AgentKey } from "@/lib/agent-auth/signing";
import { createMemoryRateLimiter } from "@/lib/inquiries/rate-limit";
import { agentStatusPath, serveAgentStatus, type AgentStatusDeps } from "./http";
import { createLocalAgentStatusStore } from "./local-store";
import { agentHealth, agentOfflineMinutes, appendSnapshot } from "./store";
import type { AgentStatusReport, AgentStatusSnapshot } from "./types";
import { agentStatusLimits, parseAgentStatus } from "./validate";

const pullKey: AgentKey = { id: "pull-test-current", secret: "TEST-ONLY-NOT-A-SECRET-pull-current" };
const pushKey: AgentKey = { id: "push-test-current", secret: "TEST-ONLY-NOT-A-SECRET-push-current" };
const pushPrevious: AgentKey = { id: "push-test-previous", secret: "TEST-ONLY-NOT-A-SECRET-push-previous" };
const secrets: AcceptedAgentSecrets = { pull: [pullKey], push: [pushKey, pushPrevious] };

const NOW = new Date("2026-12-08T10:00:00.000Z");
const nowSec = Math.floor(NOW.getTime() / 1000);
const origin = "http://localhost:3000";
const enc = new TextEncoder();
const tempFile = () => path.join(mkdtempSync(path.join(tmpdir(), "m2-agent-status-")), "agent-status.json");

const report = (extra: Record<string, unknown> = {}): Record<string, unknown> => ({
  agentVersion: "1.4.2",
  alive: true,
  lastBackupAt: "2026-12-08T03:00:00Z",
  dailyModelSpend: { amount: 1.25, currency: "USD" },
  errorsSinceLastSnapshot: 0,
  jobs: [
    { name: "inquiry_poll", lastRunAt: "2026-12-08T09:55:00Z", result: "ok" },
    { name: "backup", lastRunAt: "2026-12-08T03:00:00Z", result: "ok" },
  ],
  ...extra,
});

function setup(over: Partial<AgentStatusDeps> = {}) {
  let now = NOW;
  const store = createLocalAgentStatusStore(tempFile());
  const deps: AgentStatusDeps = {
    secrets: () => secrets,
    store,
    replay: createMemoryReplayStore(),
    limiter: createMemoryRateLimiter({ limit: 1000, windowMs: 60_000 }),
    now: () => now,
    ...over,
  };
  return { store, deps, setNow: (d: Date) => void (now = d) };
}

interface Call {
  method?: string;
  target?: string;
  body?: string;
  key?: AgentKey;
  signed?: { target?: string; body?: string };
  timestamp?: number;
  unsigned?: boolean;
  headers?: Record<string, string>;
}

let tick = 0;
async function call(deps: AgentStatusDeps, c: Call = {}) {
  const method = c.method ?? "POST";
  const target = c.target ?? agentStatusPath;
  const body = c.body ?? JSON.stringify(report());
  // всяка заявка с друго време, за да не се брои за повторение
  const timestamp = c.timestamp ?? nowSec - (tick = (tick + 1) % 200);
  const headers: Record<string, string> = c.unsigned
    ? {}
    : { ...signAgentRequest({ method, path: c.signed?.target ?? target, body: enc.encode(c.signed?.body ?? body) }, c.key ?? pushKey, timestamp) };
  const request = new Request(origin + target, { method, headers: { ...headers, ...c.headers }, ...(method === "POST" ? { body } : {}) });
  const response = await serveAgentStatus(request, deps);
  return { status: response.status, json: (await response.json()) as Record<string, unknown>, headers: response.headers, timestamp };
}

const parse = (value: unknown) => parseAgentStatus(enc.encode(typeof value === "string" ? value : JSON.stringify(value)), NOW);
const fieldsOf = (value: unknown) => {
  const r = parse(value);
  return r.ok ? {} : r.fields;
};

describe("приемане на състоянието: подпис и ред на проверките", () => {
  it("подписана снимка с ключа за изпращане се записва като последна", async () => {
    const { store, deps } = setup();
    const r = await call(deps);
    expect(r.status).toBe(200);
    expect(r.json).toEqual({ ok: true, receivedAt: NOW.toISOString() });
    expect(r.headers.get("cache-control")).toBe("no-store");
    const latest = await store.latest();
    expect(latest).toMatchObject({ agentVersion: "1.4.2", alive: true, keyId: pushKey.id, receivedAt: NOW.toISOString(), errorsSinceLastSnapshot: 0 });
    expect(latest?.lastBackupAt).toBe("2026-12-08T03:00:00.000Z");
    expect(latest?.jobs.map((j) => j.name)).toEqual(["inquiry_poll", "backup"]);
  });

  it("предишният ключ за изпращане важи при смяна на ключовете", async () => {
    const { store, deps } = setup();
    expect((await call(deps, { key: pushPrevious })).status).toBe(200);
    expect((await store.latest())?.keyId).toBe(pushPrevious.id);
  });

  it("ключът за теглене се отказва и нищо не се записва", async () => {
    const { store, deps } = setup();
    const r = await call(deps, { key: pullKey });
    expect([r.status, r.json.error]).toEqual([401, "invalid_signature"]);
    expect(await store.latest()).toBeNull();
  });

  it("без подпис, старо и бъдещо време", async () => {
    const { store, deps } = setup();
    expect((await call(deps, { unsigned: true })).json.error).toBe("missing_signature");
    expect((await call(deps, { timestamp: nowSec - 301 })).json.error).toBe("stale_timestamp");
    expect((await call(deps, { timestamp: nowSec + 301 })).json.error).toBe("future_timestamp");
    expect(await store.latest()).toBeNull();
  });

  it("подправено тяло или адрес се отказва", async () => {
    const { store, deps } = setup();
    const tampered = await call(deps, { body: JSON.stringify(report({ alive: false })), signed: { body: JSON.stringify(report()) } });
    expect([tampered.status, tampered.json.error]).toEqual([401, "invalid_signature"]);
    const otherPath = await call(deps, { signed: { target: "/api/agent/v1/inquiries" } });
    expect([otherPath.status, otherPath.json.error]).toEqual([401, "invalid_signature"]);
    expect(await store.latest()).toBeNull();
  });

  it("същата подписана заявка втори път се отказва и не се записва втори път", async () => {
    const { store, deps } = setup();
    const first = await call(deps);
    expect(first.status).toBe(200);
    const again = await call(deps, { timestamp: first.timestamp });
    expect([again.status, again.json.error]).toEqual([401, "replayed"]);
    expect(await store.history()).toHaveLength(1);
  });

  it("твърде голямо тяло се отказва преди подписа, и по обявен, и по истински размер", async () => {
    const { store, deps } = setup();
    const big = JSON.stringify(report({ jobs: Array.from({ length: 30 }, (_, i) => ({ name: `job_${"x".repeat(30)}_${i}`, lastRunAt: "2026-12-08T09:55:00Z", result: "ok", pad: "y".repeat(400) })) }));
    expect(enc.encode(big).byteLength).toBeGreaterThan(agentStatusLimits.bodyBytes);
    const real = await call(deps, { body: big, unsigned: true });
    expect([real.status, real.json.error]).toEqual([413, "too_large"]);
    const announced = await call(deps, { headers: { "content-length": String(agentStatusLimits.bodyBytes + 1) }, unsigned: true });
    expect([announced.status, announced.json.error]).toEqual([413, "too_large"]);
    expect(await store.latest()).toBeNull();
  });

  it("непознато поле се отказва с 400 и нищо не се записва", async () => {
    const { store, deps } = setup();
    const r = await call(deps, { body: JSON.stringify(report({ customerName: "Иван Иванов" })) });
    expect([r.status, r.json.error]).toEqual([400, "bad_request"]);
    expect(r.json.fields).toEqual({ "unknown.0": "unknown" });
    // името и стойността на чуждото поле не се връщат
    expect(JSON.stringify(r.json)).not.toMatch(/customerName|Иван/);
    expect(await store.latest()).toBeNull();
  });

  it("грешен метод, заявка след адреса, липсващи ключове и липсващо хранилище", async () => {
    const { deps } = setup();
    const get = await call(deps, { method: "GET" });
    expect([get.status, get.json.error, get.headers.get("allow")]).toEqual([405, "method_not_allowed", "POST"]);
    const query = await call(deps, { target: `${agentStatusPath}?x=1` });
    expect([query.status, query.json.error]).toEqual([400, "bad_request"]);
    const noKeys = await call(setup({ secrets: () => { throw new Error("missing"); } }).deps);
    expect([noKeys.status, noKeys.json.error]).toEqual([503, "not_configured"]);
    // продукционна сборка без база: подписан агент научава, че няма хранилище; неподписан не научава нищо
    const noStore = setup({ store: null }).deps;
    expect((await call(noStore)).json.error).toBe("storage_unavailable");
    expect((await call(noStore, { unsigned: true })).json.error).toBe("missing_signature");
  });

  it("ограничението по адрес важи и тук", async () => {
    const { deps } = setup({ limiter: createMemoryRateLimiter({ limit: 2, windowMs: 60_000 }) });
    await call(deps);
    await call(deps);
    const third = await call(deps);
    expect([third.status, third.json.error]).toEqual([429, "rate_limited"]);
    expect(Number(third.headers.get("retry-after"))).toBeGreaterThan(0);
  });

  it("грешка в хранилището дава 500 без подробности", async () => {
    const { deps } = setup({ store: { kind: "broken", record: async () => { throw new Error("диск D:\\tajno"); }, latest: async () => null, history: async () => [] } });
    const r = await call(deps);
    expect(r.status).toBe(500);
    expect(r.json).toEqual({ error: "internal" });
  });
});

describe("строгата схема на снимката", () => {
  it("приема пълна снимка и я връща в един и същ вид", () => {
    const r = parse(report({ errorsSinceLastSnapshot: 2, errorCodes: ["bizzio_timeout", "llm.rate_limit"], jobs: [{ name: "backup", lastRunAt: null, result: "failed", errorCode: "disk_full" }] }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const expected: AgentStatusReport = {
      agentVersion: "1.4.2",
      alive: true,
      lastBackupAt: "2026-12-08T03:00:00.000Z",
      dailyModelSpend: { amount: 1.25, currency: "USD" },
      errorsSinceLastSnapshot: 2,
      errorCodes: ["bizzio_timeout", "llm.rate_limit"],
      jobs: [{ name: "backup", lastRunAt: null, result: "failed", errorCode: "disk_full" }],
    };
    expect(r.report).toEqual(expected);
  });

  it("липсващо задължително поле и грешен вид", () => {
    const withoutAlive: Record<string, unknown> = { ...report() };
    delete withoutAlive.alive;
    expect(fieldsOf(withoutAlive)).toEqual({ alive: "required" });
    expect(fieldsOf(report({ alive: "yes" }))).toEqual({ alive: "invalid" });
    expect(fieldsOf(report({ errorsSinceLastSnapshot: 1.5 }))).toEqual({ errorsSinceLastSnapshot: "invalid" });
    expect(fieldsOf(report({ errorsSinceLastSnapshot: -1 }))).toEqual({ errorsSinceLastSnapshot: "invalid" });
    expect(fieldsOf(report({ dailyModelSpend: { amount: -1, currency: "USD" } }))).toEqual({ "dailyModelSpend.amount": "invalid" });
    expect(fieldsOf(report({ dailyModelSpend: { amount: 1, currency: "BGN" } }))).toEqual({ "dailyModelSpend.currency": "invalid" });
    expect(fieldsOf(report({ dailyModelSpend: 3 }))).toEqual({ dailyModelSpend: "invalid" });
    expect(fieldsOf("[]")).toEqual({ body: "invalid" });
    expect(fieldsOf("{не е json")).toEqual({ body: "invalid" });
  });

  it("непознати полета на всяко ниво", () => {
    expect(fieldsOf(report({ note: "x" }))).toEqual({ "unknown.0": "unknown" });
    expect(fieldsOf(report({ dailyModelSpend: { amount: 1, currency: "USD", tokens: 5 } }))).toEqual({ "dailyModelSpend.unknown.0": "unknown" });
    expect(fieldsOf(report({ jobs: [{ name: "backup", lastRunAt: null, result: "ok", output: "готово" }] }))).toEqual({ "jobs.0.unknown.0": "unknown" });
  });

  it("времената са само ISO в UTC и не са в бъдещето", () => {
    expect(fieldsOf(report({ lastBackupAt: "2026-12-08 03:00" }))).toEqual({ lastBackupAt: "invalid" });
    expect(fieldsOf(report({ lastBackupAt: "2026-12-08T03:00:00+02:00" }))).toEqual({ lastBackupAt: "invalid" });
    expect(fieldsOf(report({ lastBackupAt: "2026-13-40T03:00:00Z" }))).toEqual({ lastBackupAt: "invalid" });
    expect(fieldsOf(report({ lastBackupAt: "2026-12-08T10:10:00Z" }))).toEqual({ lastBackupAt: "invalid" });
    expect(parse(report({ lastBackupAt: null })).ok).toBe(true);
    expect(parse(report({ lastBackupAt: "2026-12-08T10:04:00Z" })).ok).toBe(true);
  });

  it("лични данни и свободен текст не минават като име на задача, код на грешка или версия", () => {
    const job = (name: unknown, more: Record<string, unknown> = {}) => report({ jobs: [{ name, lastRunAt: null, result: "ok", ...more }] });
    for (const bad of ["Иван Иванов", "ivan@primer.test", "+359885000001", "0885000001", "call ivan back", "Backup", "", "x".repeat(41), "n0885000001", 7]) {
      expect(fieldsOf(job(bad)), String(bad)).toEqual({ "jobs.0.name": "invalid" });
    }
    expect(fieldsOf(job("backup", { result: "failed", errorCode: "клиентът Иван не вдига" }))).toEqual({ "jobs.0.errorCode": "invalid" });
    expect(fieldsOf(job("backup", { result: "ok", errorCode: "disk_full" }))).toEqual({ "jobs.0.errorCode": "invalid" });
    expect(fieldsOf(job("backup", { result: "done" }))).toEqual({ "jobs.0.result": "invalid" });
    expect(fieldsOf(report({ errorCodes: ["ivan@primer.test"] }))).toEqual({ "errorCodes.0": "invalid" });
    expect(fieldsOf(report({ errorCodes: ["a_b", "a_b"] }))).toEqual({ "errorCodes.1": "duplicate" });
    expect(fieldsOf(report({ agentVersion: "версия на Иван" }))).toEqual({ agentVersion: "invalid" });
    expect(fieldsOf(report({ agentVersion: "0885000001" }))).toEqual({ agentVersion: "invalid" });
  });

  it("границите за брой задачи, кодове и повторени имена", () => {
    const many = Array.from({ length: 31 }, (_, i) => ({ name: `job_${i}`, lastRunAt: null, result: "ok" }));
    expect(fieldsOf(report({ jobs: many }))).toEqual({ jobs: "tooMany" });
    expect(fieldsOf(report({ errorCodes: Array.from({ length: 11 }, (_, i) => `code_${i}`) }))).toEqual({ errorCodes: "tooMany" });
    expect(fieldsOf(report({ jobs: [{ name: "backup", lastRunAt: null, result: "ok" }, { name: "backup", lastRunAt: null, result: "ok" }] }))).toEqual({ "jobs.1.name": "duplicate" });
    expect(parse(report({ jobs: [] })).ok).toBe(true);
  });
});

const snap = (receivedAt: string, extra: Partial<AgentStatusSnapshot> = {}): AgentStatusSnapshot => ({
  agentVersion: "1.4.2",
  alive: true,
  lastBackupAt: null,
  dailyModelSpend: { amount: 0, currency: "USD" },
  errorsSinceLastSnapshot: 0,
  jobs: [],
  receivedAt,
  keyId: pushKey.id,
  ...extra,
});

describe("последната снимка и кратката история", () => {
  it("пази последната и историята, най-новите първи", async () => {
    const { store, deps, setNow } = setup();
    await call(deps, { body: JSON.stringify(report({ errorsSinceLastSnapshot: 1 })) });
    setNow(new Date("2026-12-08T10:05:00.000Z"));
    await call(deps, { body: JSON.stringify(report({ errorsSinceLastSnapshot: 4 })), timestamp: nowSec + 290 });
    expect((await store.latest())?.errorsSinceLastSnapshot).toBe(4);
    expect((await store.history()).map((s) => s.errorsSinceLastSnapshot)).toEqual([4, 1]);
    expect(await store.history(1)).toHaveLength(1);
  });

  it("снимките по-стари от 7 дни се махат при следващия запис", () => {
    const history = [snap("2026-12-01T09:59:59.000Z"), snap("2026-12-01T10:00:00.000Z"), snap("2026-12-07T10:00:00.000Z")];
    const next = appendSnapshot(history, snap("2026-12-08T10:00:00.000Z"));
    expect(next.map((s) => s.receivedAt)).toEqual(["2026-12-01T10:00:00.000Z", "2026-12-07T10:00:00.000Z", "2026-12-08T10:00:00.000Z"]);
  });

  it("таванът на броя маха най-старите", () => {
    const history = Array.from({ length: 5 }, (_, i) => snap(`2026-12-08T09:0${i}:00.000Z`));
    const next = appendSnapshot(history, snap("2026-12-08T10:00:00.000Z"), 7, 3);
    expect(next.map((s) => s.receivedAt)).toEqual(["2026-12-08T09:03:00.000Z", "2026-12-08T09:04:00.000Z", "2026-12-08T10:00:00.000Z"]);
  });
});

describe("състоянието за панела (с подаден часовник)", () => {
  it("няма снимка: не се е свързвал", () => {
    expect(agentHealth(null, NOW)).toEqual({ health: "never", minutesSince: null, failedJobs: [] });
  });

  it("на линия до прага, после не се обажда", () => {
    const latest = snap("2026-12-08T09:40:00.000Z");
    expect(agentHealth(latest, new Date("2026-12-08T10:09:59.000Z"))).toMatchObject({ health: "online", minutesSince: 29 });
    expect(agentHealth(latest, new Date("2026-12-08T10:10:00.000Z"))).toMatchObject({ health: "offline", minutesSince: 30 });
    expect(agentHealth(latest, new Date("2026-12-08T09:50:00.000Z"), 10)).toMatchObject({ health: "offline", minutesSince: 10 });
  });

  it("обажда се, но съобщава проблем; неуспелите задачи се изброяват", () => {
    const latest = snap("2026-12-08T09:59:00.000Z", {
      alive: false,
      jobs: [
        { name: "backup", lastRunAt: "2026-12-08T03:00:00.000Z", result: "failed", errorCode: "disk_full" },
        { name: "inquiry_poll", lastRunAt: "2026-12-08T09:55:00.000Z", result: "ok" },
      ],
    });
    expect(agentHealth(latest, NOW)).toEqual({ health: "unwell", minutesSince: 1, failedJobs: ["backup"] });
  });

  it("прагът се чете от средата, с временна стойност 30 минути", () => {
    expect(agentOfflineMinutes({})).toBe(30);
    expect(agentOfflineMinutes({ M2_AGENT_OFFLINE_MINUTES: "10" })).toBe(10);
    expect(agentOfflineMinutes({ M2_AGENT_OFFLINE_MINUTES: "нещо" })).toBe(30);
    expect(agentOfflineMinutes({ M2_AGENT_OFFLINE_MINUTES: "0" })).toBe(30);
  });
});
