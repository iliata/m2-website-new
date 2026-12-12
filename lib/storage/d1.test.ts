/**
 * Replay protection and rate limiting on D1, and how the binding is found. The database is the real schema from
 * migrations/ on in-memory SQLite (sqlite-d1.ts). Keys, signatures and addresses are made up.
 */
import { afterEach, describe, expect, it } from "vitest";
import { replayExpiry } from "@/lib/agent-auth/replay";
import { agentClockSkewSeconds } from "@/lib/agent-auth/signing";
import { agentRate } from "@/lib/inquiries/agent-http";
import { defaultRate } from "@/lib/inquiries/rate-limit";
import { d1FromEnv } from "./d1";
import { createD1RateLimiter } from "./d1-rate-limit";
import { createD1ReplayStore } from "./d1-replay";
import { createSqliteD1, migrationSql } from "./sqlite-d1";

const cloudflareContext = Symbol.for("__cloudflare-context__");
const globals = globalThis as Record<symbol, unknown>;

describe("връзката с D1 от средата на Cloudflare", () => {
  afterEach(() => void delete globals[cloudflareContext]);

  it("няма среда, няма връзка или връзката не е база: null", () => {
    expect(d1FromEnv()).toBeNull();
    globals[cloudflareContext] = {};
    expect(d1FromEnv()).toBeNull();
    globals[cloudflareContext] = { env: {} };
    expect(d1FromEnv()).toBeNull();
    globals[cloudflareContext] = { env: { DB: "not-a-database" } };
    expect(d1FromEnv()).toBeNull();
    globals[cloudflareContext] = { env: { OTHER: createSqliteD1() } };
    expect(d1FromEnv()).toBeNull();
  });

  it("връзката DB се връща, и то тази от текущата среда при всяко извикване", () => {
    const first = createSqliteD1();
    const second = createSqliteD1();
    globals[cloudflareContext] = { env: { DB: first } };
    expect(d1FromEnv()).toBe(first);
    globals[cloudflareContext] = { env: { DB: second } };
    expect(d1FromEnv()).toBe(second);
  });
});

describe("миграцията", () => {
  it("са обикновен SQL без транзакции, PRAGMA и тригери (така ги приема wrangler) и се прилагат на празна база", () => {
    for (const sql of migrationSql()) expect(sql.replace(/--.*$/gm, "")).not.toMatch(/\b(BEGIN|COMMIT|PRAGMA|TRIGGER)\b/i);
    const tables = (createSqliteD1().raw.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all() as { name: string }[]).map((t) => t.name);
    expect(tables).toEqual(["admin_audit", "admin_staff", "agent_replay", "agent_status", "inquiries", "inquiry_assignments", "inquiry_notes", "inquiry_number_counters", "inquiry_rev_counter", "inquiry_status_history", "mail_log", "rate_limits"]);
  });
});

describe("защитата от повторение (D1)", () => {
  const now = 1_800_000_000;
  const until = replayExpiry(now);

  it("същият подпис от същия ключ минава само веднъж, докато важи", async () => {
    const store = createD1ReplayStore(createSqliteD1());
    expect(await store.remember("key-a", "sig-1", until, now)).toBe(true);
    expect(await store.remember("key-a", "sig-1", until, now + 10)).toBe(false);
    // друг ключ или друг подпис е друга заявка
    expect(await store.remember("key-b", "sig-1", until, now)).toBe(true);
    expect(await store.remember("key-a", "sig-2", until, now)).toBe(true);
  });

  it("помни подписа поне докато заявката още би минала по време", async () => {
    const store = createD1ReplayStore(createSqliteD1());
    await store.remember("key-a", "sig-1", until, now);
    expect(await store.remember("key-a", "sig-1", until, now + agentClockSkewSeconds)).toBe(false);
    // точно в секундата на изтичането още се помни (както в паметта)
    expect(await store.remember("key-a", "sig-1", until, until)).toBe(false);
  });

  it("двадесет едновременни еднакви заявки през два екземпляра: минава точно една", async () => {
    const db = createSqliteD1();
    const results = await Promise.all(Array.from({ length: 20 }, () => createD1ReplayStore(db).remember("key-a", "sig-1", until, now)));
    expect(results.filter(Boolean)).toHaveLength(1);
  });

  it("изтекъл подпис може да се запомни отново", async () => {
    const store = createD1ReplayStore(createSqliteD1());
    expect(await store.remember("k", "old", 100, 50)).toBe(true);
    expect(await store.remember("k", "old", 1000, 200)).toBe(true);
    expect(await store.remember("k", "old", 1000, 300)).toBe(false);
  });

  it("изтеклите се чистят по малко при всяка заявка, а важащите остават", async () => {
    const db = createSqliteD1();
    const store = createD1ReplayStore(db);
    for (let i = 0; i < 120; i++) await store.remember("k", `expired-${i}`, 100, 50);
    await store.remember("k", "live", 1000, 50);
    const left = () => (db.raw.prepare("SELECT COUNT(*) AS n FROM agent_replay").get() as { n: number }).n;
    expect(left()).toBe(121);
    // всяка заявка маха най-много 50 изтекли
    await store.remember("k", "new-1", 1000, 200);
    expect(left()).toBe(72);
    await store.remember("k", "new-2", 1000, 200);
    await store.remember("k", "new-3", 1000, 200);
    expect(left()).toBe(4);
    expect(await store.remember("k", "live", 1000, 200)).toBe(false);
    db.takeQueryCount();
    await store.remember("k", "new-4", 1000, 200);
    expect(db.takeQueryCount()).toBe(2);
  });
});

describe("ограничение по адрес (D1, фиксиран прозорец)", () => {
  const at = (sec: number) => new Date(Date.UTC(2026, 11, 8, 9, 0, sec));
  const limiter = (limit: number, db = createSqliteD1(), scope = "test") => createD1RateLimiter(db, { scope, limit, windowMs: 60_000 });

  it("пуска до лимита, после отказва и казва след колко секунди", async () => {
    const l = limiter(3);
    for (const s of [0, 1, 2]) expect(await l.hit("203.0.113.5", at(s))).toEqual({ ok: true, retryAfterSec: 0 });
    expect(await l.hit("203.0.113.5", at(10))).toEqual({ ok: false, retryAfterSec: 50 });
    expect(await l.hit("203.0.113.5", at(59))).toEqual({ ok: false, retryAfterSec: 1 });
  });

  it("адресите се броят отделно, а новият прозорец започва от нула", async () => {
    const l = limiter(2);
    await l.hit("203.0.113.5", at(0));
    await l.hit("203.0.113.5", at(30));
    expect(await l.hit("203.0.113.5", at(40))).toMatchObject({ ok: false });
    expect(await l.hit("203.0.113.6", at(40))).toMatchObject({ ok: true });
    expect(await l.hit("203.0.113.5", at(60))).toMatchObject({ ok: true });
  });

  it("отказаните опити не удължават забраната", async () => {
    const l = limiter(1);
    await l.hit("a", at(0));
    for (let s = 1; s < 60; s += 7) expect(await l.hit("a", at(s))).toMatchObject({ ok: false });
    expect(await l.hit("a", at(60))).toMatchObject({ ok: true });
  });

  it("петдесет едновременни опита през различни екземпляри: минават точно толкова, колкото е лимитът", async () => {
    const db = createSqliteD1();
    const results = await Promise.all(Array.from({ length: 50 }, () => limiter(10, db).hit("203.0.113.5", at(5))));
    expect(results.filter((r) => r.ok)).toHaveLength(10);
  });

  it("формата и адресите на агента се броят отделно за един и същ адрес, със своите граници", async () => {
    const db = createSqliteD1();
    const form = createD1RateLimiter(db, { scope: "form", ...defaultRate });
    const agent = createD1RateLimiter(db, { scope: "agent", ...agentRate });
    for (let i = 0; i < defaultRate.limit; i++) expect(await form.hit("203.0.113.5", at(i))).toMatchObject({ ok: true });
    expect(await form.hit("203.0.113.5", at(20))).toEqual({ ok: false, retryAfterSec: 580 });
    for (let i = 0; i < agentRate.limit; i++) expect((await agent.hit("agent:203.0.113.5", at(0))).ok).toBe(true);
    expect(await agent.hit("agent:203.0.113.5", at(0))).toEqual({ ok: false, retryAfterSec: 60 });
    expect([defaultRate, agentRate]).toEqual([{ limit: 10, windowMs: 600_000 }, { limit: 120, windowMs: 60_000 }]);
  });

  it("свършилите прозорци се чистят; едно броене е две заявки към базата", async () => {
    const db = createSqliteD1();
    const l = limiter(5, db);
    for (let i = 0; i < 30; i++) await l.hit(`198.51.100.${i}`, at(0));
    const left = () => (db.raw.prepare("SELECT COUNT(*) AS n FROM rate_limits").get() as { n: number }).n;
    expect(left()).toBe(30);
    db.takeQueryCount();
    await l.hit("203.0.113.5", at(60));
    expect(db.takeQueryCount()).toBe(2);
    expect(left()).toBe(1);
  });
});
