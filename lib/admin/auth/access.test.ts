/**
 * Етап П1: пропускът на Access и служителите в D1. Пропуските са подписани с наш тестов ключ (Web Crypto), базата е
 * истинската схема от migrations/ на sqlite. Без истински тайни и без мрежа.
 */
import { beforeAll, describe, expect, it } from "vitest";
import { createSqliteD1, type SqliteD1 } from "@/lib/storage/sqlite-d1";
import { createD1Audit, createD1Staff } from "../store/d1-staff";
import { createAccessKeys, teamIssuer, verifyAccessJwt, type KeySource } from "./access-jwt";
import { resolveAccessUser, type AccessDeps } from "./access-core";

const ISS = "https://m2-test.cloudflareaccess.com";
const AUD = "aud-panel-test";
const NOW = Date.UTC(2026, 11, 12, 10, 0, 0);
const nowS = Math.floor(NOW / 1000);

let signer: CryptoKey;
let other: CryptoKey;
let jwk: JsonWebKey;

const b64url = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64url");
const enc = (o: unknown) => b64url(new TextEncoder().encode(JSON.stringify(o)));

async function token(claims: Record<string, unknown>, opts: { kid?: string; alg?: string; key?: CryptoKey } = {}) {
  const head = enc({ alg: opts.alg ?? "RS256", kid: opts.kid ?? "k1", typ: "JWT" });
  const body = enc({ iss: ISS, aud: [AUD], exp: nowS + 600, nbf: nowS - 5, iat: nowS - 5, ...claims });
  const sig = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", opts.key ?? signer, new TextEncoder().encode(`${head}.${body}`)));
  return `${head}.${body}.${b64url(sig)}`;
}

beforeAll(async () => {
  const params = { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" } as const;
  const pair = await crypto.subtle.generateKey(params, true, ["sign", "verify"]);
  signer = pair.privateKey;
  jwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  other = (await crypto.subtle.generateKey(params, true, ["sign", "verify"])).privateKey;
});

/** изтегляне на ключовете през подменен fetch; брои заявките */
function keysFrom(kids: string[]) {
  let calls = 0;
  const fetchImpl = (async (url: string) => {
    calls++;
    expect(url).toBe(`${ISS}/cdn-cgi/access/certs`);
    return new Response(JSON.stringify({ keys: kids.map((kid) => ({ ...jwk, kid, alg: "RS256", use: "sig" })) }), { status: 200 });
  }) as unknown as typeof fetch;
  let clock = NOW;
  const keys = createAccessKeys(ISS, fetchImpl, () => clock);
  return { keys, calls: () => calls, tick: (ms: number) => (clock += ms), setKids: (k: string[]) => kids.splice(0, kids.length, ...k) };
}

function setup(ownerEmail?: string) {
  const db: SqliteD1 = createSqliteD1();
  const staff = createD1Staff(db, () => new Date(NOW));
  const audit = createD1Audit(db, () => new Date(NOW));
  const deps = (keys: KeySource): AccessDeps => ({ issuer: ISS, aud: AUD, keys, staff, audit, ownerEmail, now: NOW });
  const add = (id: string, email: string, role: string, active = 1) =>
    db.raw.prepare("INSERT INTO admin_staff (id, email, name, role, active, created_at, created_by, updated_at) VALUES (?, ?, ?, ?, ?, ?, 'test', ?)").run(id, email, id, role, active, "2026-12-01", "2026-12-01");
  const auditRows = () => db.raw.prepare("SELECT actor_kind, action, entity, meta FROM admin_audit ORDER BY seq").all() as { actor_kind: string; action: string; entity: string; meta: string }[];
  return { db, staff, audit, deps, add, auditRows };
}

describe("адресът на екипа", () => {
  it("приема име, домейн или адрес и отказва чужд домейн", () => {
    expect(teamIssuer("m2-test")).toBe(ISS);
    expect(teamIssuer("M2-Test.cloudflareaccess.com")).toBe(ISS);
    expect(teamIssuer("https://m2-test.cloudflareaccess.com/")).toBe(ISS);
    expect(teamIssuer("evil.example.com")).toBeNull();
    expect(teamIssuer("")).toBeNull();
  });
});

describe("проверката на пропуска", () => {
  const verify = async (t: string, keys: KeySource) => verifyAccessJwt(t, { issuer: ISS, aud: AUD, keys, now: NOW });

  it("валиден пропуск минава и носи имейла", async () => {
    const r = await verify(await token({ email: "a@m2.test" }), keysFrom(["k1"]).keys);
    expect(r).toMatchObject({ ok: true, claims: { email: "a@m2.test" } });
  });
  it("отказва изтекъл, още невалиден, чужд aud, чужд iss, чужд подпис, alg none и счупен пропуск", async () => {
    const k = keysFrom(["k1"]).keys;
    expect(await verify(await token({ email: "a@m2.test", exp: nowS - 60 }), k)).toMatchObject({ ok: false, reason: "expired" });
    expect(await verify(await token({ email: "a@m2.test", nbf: nowS + 600 }), k)).toMatchObject({ ok: false, reason: "not_yet" });
    expect(await verify(await token({ email: "a@m2.test", aud: ["other-app"] }), k)).toMatchObject({ ok: false, reason: "aud" });
    expect(await verify(await token({ email: "a@m2.test", iss: "https://evil.cloudflareaccess.com" }), k)).toMatchObject({ ok: false, reason: "iss" });
    expect(await verify(await token({ email: "a@m2.test" }, { key: other }), k)).toMatchObject({ ok: false, reason: "signature" });
    expect(await verify(await token({ email: "a@m2.test" }, { alg: "none" }), k)).toMatchObject({ ok: false, reason: "alg" });
    expect(await verify("not.a.jwt!", k)).toMatchObject({ ok: false, reason: "malformed" });
    // подменено съдържание със стария подпис
    const t = await token({ email: "a@m2.test" });
    const [h, , s] = t.split(".");
    expect(await verify(`${h}.${enc({ iss: ISS, aud: [AUD], exp: nowS + 600, email: "owner@m2.test" })}.${s}`, k)).toMatchObject({ ok: false, reason: "signature" });
  });
  it("непознат kid: ключовете се теглят наново, но най-много веднъж на минута", async () => {
    const src = keysFrom(["k1"]);
    expect(await verify(await token({ email: "a@m2.test" }), src.keys)).toMatchObject({ ok: true });
    expect(src.calls()).toBe(1);
    src.setKids(["k2"]);
    expect(await verify(await token({ email: "a@m2.test" }, { kid: "k2" }), src.keys)).toMatchObject({ ok: false, reason: "kid" });
    expect(src.calls()).toBe(1);
    src.tick(61_000);
    expect(await verify(await token({ email: "a@m2.test" }, { kid: "k2" }), src.keys)).toMatchObject({ ok: true });
    expect(src.calls()).toBe(2);
  });
});

describe("служителят по пропуска", () => {
  it("познат активен имейл влиза с ролята си (имейлът без значение от главните букви)", async () => {
    const s = setup();
    s.add("u-sales", "sales@m2.test", "sales");
    const r = await resolveAccessUser(await token({ email: "Sales@M2.test" }), s.deps(keysFrom(["k1"]).keys));
    expect(r).toMatchObject({ ok: true, user: { id: "u-sales", role: "sales" }, bootstrapped: false });
  });
  it("непознат и спрян получават отказ, записан в журнала без имейл", async () => {
    const s = setup();
    s.add("u-old", "old@m2.test", "editor", 0);
    const keys = keysFrom(["k1"]).keys;
    expect(await resolveAccessUser(await token({ email: "nobody@m2.test" }), s.deps(keys))).toEqual({ ok: false, reason: "unknown" });
    expect(await resolveAccessUser(await token({ email: "old@m2.test" }), s.deps(keys))).toEqual({ ok: false, reason: "inactive" });
    const rows = s.auditRows();
    expect(rows.map((r) => JSON.parse(r.meta).reason)).toEqual(["unknown", "inactive"]);
    expect(JSON.stringify(rows)).not.toContain("@");
  });
  it("служебният токен никога не е служител, дори с имейл на собственика в таблицата", async () => {
    const s = setup("owner@m2.test");
    s.add("u-owner", "owner@m2.test", "owner");
    const keys = keysFrom(["k1"]).keys;
    expect(await resolveAccessUser(await token({ common_name: "abc.access", type: "app" }), s.deps(keys))).toEqual({ ok: false, reason: "service_token" });
    expect(await resolveAccessUser(await token({ common_name: "abc.access", email: "owner@m2.test" }), s.deps(keys))).toEqual({ ok: false, reason: "service_token" });
  });
  it("без пропуск и с невалиден пропуск: отказ", async () => {
    const s = setup("owner@m2.test");
    const keys = keysFrom(["k1"]).keys;
    expect(await resolveAccessUser(null, s.deps(keys))).toEqual({ ok: false, reason: "missing" });
    expect(await resolveAccessUser(await token({ email: "owner@m2.test" }, { key: other }), s.deps(keys))).toEqual({ ok: false, reason: "signature" });
    expect(await s.staff.list()).toEqual([]);
  });
});

describe("първият собственик от M2_ADMIN_OWNER_EMAIL", () => {
  it("се създава веднъж, записва се в журнала, а втори вход не създава нов", async () => {
    const s = setup("Owner@M2.test");
    const keys = keysFrom(["k1"]).keys;
    const first = await resolveAccessUser(await token({ email: "owner@m2.test" }), s.deps(keys));
    expect(first).toMatchObject({ ok: true, user: { role: "owner", email: "owner@m2.test" }, bootstrapped: true });
    const again = await resolveAccessUser(await token({ email: "owner@m2.test" }), s.deps(keys));
    expect(again).toMatchObject({ ok: true, bootstrapped: false });
    expect((await s.staff.list()).length).toBe(1);
    expect(s.auditRows()).toEqual([expect.objectContaining({ actor_kind: "system", action: "insert", entity: "staff" })]);
  });
  it("друг имейл не става собственик", async () => {
    const s = setup("owner@m2.test");
    expect(await resolveAccessUser(await token({ email: "someone@m2.test" }), s.deps(keysFrom(["k1"]).keys))).toEqual({ ok: false, reason: "unknown" });
    expect(await s.staff.list()).toEqual([]);
  });
  it("щом има активен собственик, настройката не прави нищо (без вход „отзад“)", async () => {
    const s = setup("late@m2.test");
    s.add("u-owner", "owner@m2.test", "owner");
    expect(await resolveAccessUser(await token({ email: "late@m2.test" }), s.deps(keysFrom(["k1"]).keys))).toEqual({ ok: false, reason: "unknown" });
    expect((await s.staff.list()).map((u) => u.id)).toEqual(["u-owner"]);
  });
  it("спрян служител с имейла от настройката не става собственик", async () => {
    const s = setup("old@m2.test");
    s.add("u-old", "old@m2.test", "editor", 0);
    expect(await resolveAccessUser(await token({ email: "old@m2.test" }), s.deps(keysFrom(["k1"]).keys))).toEqual({ ok: false, reason: "inactive" });
    expect((await s.staff.get("u-old"))?.role).toBe("editor");
  });
  it("две едновременни заявки създават един собственик", async () => {
    const s = setup("owner@m2.test");
    const keys = keysFrom(["k1"]).keys;
    const t = await token({ email: "owner@m2.test" });
    const [a, b] = await Promise.all([resolveAccessUser(t, s.deps(keys)), resolveAccessUser(t, s.deps(keys))]);
    expect(a.ok && b.ok).toBe(true);
    expect((await s.staff.list()).length).toBe(1);
    expect(s.auditRows().length).toBe(1);
  });
});

describe("журналът в D1", () => {
  it("записва и чете с филтри", async () => {
    const s = setup();
    await s.audit.record({ actorKind: "staff", actorId: "u1", action: "login", entity: "session", entityId: "access", before: null, after: { role: "owner" }, meta: null });
    await s.audit.record({ actorKind: "staff", actorId: "u2", action: "deny", entity: "permission", entityId: "x", before: null, after: null, meta: { where: "t" } });
    const all = await s.audit.list({});
    expect(all.total).toBe(2);
    expect(all.rows[0]).toMatchObject({ actorId: "u2", meta: { where: "t" } });
    expect((await s.audit.list({ actorId: "u1" })).rows).toEqual([expect.objectContaining({ action: "login", after: { role: "owner" } })]);
  });
});
