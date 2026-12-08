/**
 * The D1 inquiry store beyond the shared suite (store.test.ts runs every behavioural test against both stores):
 * the panel methods (assignee, notes, the admin list), concurrent writers, the constraints of the schema, how many
 * statements each call sends, the agent addresses on top of D1, and which store the running site picks.
 * The database is the real schema from migrations/ on in-memory SQLite (lib/storage/sqlite-d1.ts).
 * All data is made up; the keys are test strings, not secrets.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { signAgentRequest, type AcceptedAgentSecrets, type AgentKey } from "@/lib/agent-auth/signing";
import { createSqliteD1 } from "@/lib/storage/sqlite-d1";
import { filterAdminInquiries, type AdminInquiryQuery } from "./admin-list";
import { agentInquiriesPath, serveAgentInquiries, type AgentHttpDeps } from "./agent-http";
import { agentLimiter, agentReplay, inquiryStoreOrNull } from "./agent-runtime";
import { createD1InquiryStore } from "./d1-store";
import type { NewInquiry } from "./store";
import type { Inquiry } from "./types";

const idOf = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

const sample = (n: number, extra: Partial<NewInquiry> = {}): NewInquiry => ({
  id: idOf(n),
  createdAt: "2026-12-08T09:00:00.000Z",
  updatedAt: "2026-12-08T09:00:00.000Z",
  source: "general",
  locale: "bg",
  sourcePage: "/zapitvane",
  pro: false,
  customer: { name: `Тест ${n}`, phone: "+359885000001", email: "", preferredContact: "phone" },
  consent: { given: true, policyVersion: "test", timestamp: "2026-12-08T09:00:00.000Z" },
  items: [{ productCode: "TEST-001", name: "Тестов продукт", verified: true }],
  message: "",
  status: "new",
  statusHistory: [{ status: "new", at: "2026-12-08T09:00:00.000Z", actor: "site" }],
  agentRefs: {},
  idempotencyKey: `test-key-${String(n).padStart(8, "0")}`,
  ...extra,
});

function setup(start = "2026-12-08T10:00:00.000Z") {
  let t = new Date(start).getTime();
  const db = createSqliteD1();
  const open = () => createD1InquiryStore(db, () => new Date((t += 1000)));
  return { db, open, store: open() };
}

const count = (db: ReturnType<typeof createSqliteD1>, table: string) => (db.raw.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n;

describe("D1: целият запис се връща както е подаден", () => {
  it("всички полета на запитването минават през базата без промяна", async () => {
    const { store } = setup();
    const full = sample(1, {
      source: "visualizer_room",
      pro: true,
      customer: { name: "Тест „Кавички“ O'Тестов", phone: "+359885000001", email: "test@primer.test", preferredContact: "any" },
      items: [
        { productCode: "TEST-001", legacyElem: "123", name: "Тестов под", verified: true, quantity: 24.5, unit: "m2", surface: "floor" },
        { productCode: null, name: "нещо от браузъра", verified: false, room: "hol" },
      ],
      areaM2: 24.5,
      visualizer: { savedRoomId: "room-1", shareUrl: null, roomType: { id: null, label: "Вашата снимка" }, productCodesBySurface: { floor: ["TEST-001"] }, picturesAttached: 2 },
      preferredTime: "morning",
      message: "Ред 1\nРед 2 — с 'кавички' и ; DROP TABLE inquiries; --",
    });
    const { inquiry } = await store.create(full);
    expect(inquiry).toEqual({ ...full, number: "Z-2026-000001", rev: 1 });
    expect(await store.getById(full.id)).toEqual(inquiry);
    // без отговорник и бележки тези полета липсват, както във файла за разработка
    expect(Object.keys(inquiry)).not.toEqual(expect.arrayContaining(["assigneeId", "assignmentHistory", "notes"]));
  });

  it("номер над 999999 не се реже", async () => {
    const { db, store } = setup();
    db.raw.exec("INSERT INTO inquiry_number_counters (year, last_seq) VALUES ('2026', 1234566)");
    expect((await store.create(sample(1))).inquiry.number).toBe("Z-2026-1234567");
  });
});

describe("D1: отговорник и бележки (само за панела)", () => {
  it("смяната на отговорника се пише в историята и не мести rev и updatedAt", async () => {
    const { store } = setup();
    const { inquiry } = await store.create(sample(1));
    const taken = await store.assign(inquiry.id, "u-sales", { actor: "admin:u-owner" });
    expect(taken).toMatchObject({ ok: true, changed: true, inquiry: { assigneeId: "u-sales", rev: inquiry.rev, updatedAt: inquiry.updatedAt } });
    expect(await store.assign(inquiry.id, "u-sales", { actor: "admin:u-owner" })).toMatchObject({ ok: true, changed: false });
    const freed = await store.assign(inquiry.id, null, { actor: "admin:u-owner" });
    expect(freed).toMatchObject({ ok: true, changed: true, inquiry: { assigneeId: null } });
    expect((await store.getById(inquiry.id))?.assignmentHistory).toEqual([
      { at: "2026-12-08T10:00:01.000Z", assigneeId: "u-sales", actor: "admin:u-owner" },
      { at: "2026-12-08T10:00:03.000Z", assigneeId: null, actor: "admin:u-owner" },
    ]);
    expect(await store.assign(idOf(99), "u-sales", { actor: "admin:u-owner" })).toEqual({ ok: false, reason: "not_found" });
    // агентът не тегли записа наново заради отговорника
    expect((await store.list({ cursor: `r${inquiry.rev}` })).items).toEqual([]);
  });

  it("„Поеми“ от шест едновременни заявки: успява точно една, останалите научават кой го е взел", async () => {
    const { open, store } = setup();
    const { inquiry } = await store.create(sample(1));
    const results = await Promise.all(Array.from({ length: 6 }, (_, i) => open().assign(inquiry.id, `u-${i}`, { actor: `admin:u-${i}`, onlyIfFree: true })));
    const won = results.filter((r) => r.ok && r.changed);
    expect(won).toHaveLength(1);
    const winner = won[0].ok ? won[0].inquiry.assigneeId : null;
    for (const r of results) if (!r.ok) expect(r).toMatchObject({ reason: "taken", assigneeId: winner });
    const saved = await store.getById(inquiry.id);
    expect(saved?.assigneeId).toBe(winner);
    expect(saved?.assignmentHistory).toHaveLength(1);
  });

  it("бележките само се добавят, по реда на писане, и не местят rev", async () => {
    const { db, store } = setup();
    const { inquiry } = await store.create(sample(1));
    const first = await store.addNote(inquiry.id, { authorId: "u-sales", text: "първа бележка" });
    const second = await store.addNote(inquiry.id, { authorId: "u-owner", text: "втора бележка" });
    expect(first.ok && first.note).toMatchObject({ authorId: "u-sales", text: "първа бележка", at: "2026-12-08T10:00:01.000Z" });
    expect(second.ok && second.inquiry.notes?.map((n) => n.text)).toEqual(["първа бележка", "втора бележка"]);
    expect(second.ok && second.inquiry.rev).toBe(inquiry.rev);
    expect(await store.addNote(idOf(99), { authorId: "u-sales", text: "x" })).toEqual({ ok: false, reason: "not_found" });
    expect(count(db, "inquiry_notes")).toBe(2);
  });

  it("десет едновременни бележки: всички се пазят", async () => {
    const { open, store } = setup();
    const { inquiry } = await store.create(sample(1));
    await Promise.all(Array.from({ length: 10 }, (_, i) => open().addNote(inquiry.id, { authorId: "u-sales", text: `бележка ${i}` })));
    expect((await store.getById(inquiry.id))?.notes?.map((n) => n.text).sort()).toEqual(Array.from({ length: 10 }, (_, i) => `бележка ${i}`).sort());
  });
});

describe("D1: едновременни смени на статуса", () => {
  it("осем еднакви смени: една се записва, останалите са повторение; един ред в историята и един нов rev", async () => {
    const { db, open, store } = setup();
    const { inquiry } = await store.create(sample(1));
    const results = await Promise.all(Array.from({ length: 8 }, () => open().updateStatus(inquiry.id, "seen", { actor: "agent" })));
    expect(results.every((r) => r.ok)).toBe(true);
    expect(results.filter((r) => r.ok && r.changed)).toHaveLength(1);
    const saved = await store.getById(inquiry.id);
    expect(saved?.statusHistory.map((h) => h.status)).toEqual(["new", "seen"]);
    expect(saved?.rev).toBe(2);
    expect(count(db, "inquiry_status_history")).toBe(2);
  });

  it("две различни смени от един статус: печели едната, другата се отказва по правилата върху новото състояние", async () => {
    const { open, store } = setup();
    const { inquiry } = await store.create(sample(1));
    await store.updateStatus(inquiry.id, "seen", { actor: "agent" });
    const [claimed, closed] = await Promise.all([open().updateStatus(inquiry.id, "claimed", { actor: "agent" }), open().updateStatus(inquiry.id, "closed", { actor: "admin:u-owner" })]);
    const saved = await store.getById(inquiry.id);
    // „claimed“ → „closed“ е позволено, „closed“ → „claimed“ не е: историята винаги е валиден път
    if (saved?.statusHistory.length === 4) expect(claimed).toMatchObject({ ok: true, changed: true });
    else expect(claimed).toEqual({ ok: false, reason: "illegal", from: "closed", to: "claimed" });
    expect(closed).toMatchObject({ ok: true, changed: true });
    expect(saved?.status).toBe("closed");
    expect(saved?.rev).toBe(saved?.statusHistory.length);
  });

  it("смяна на статус по време на създаване на други: всеки rev е издаден точно веднъж", async () => {
    const { open, store } = setup();
    await store.create(sample(1));
    await Promise.all([...Array.from({ length: 10 }, (_, i) => open().create(sample(i + 2))), open().updateStatus(idOf(1), "seen", { actor: "agent" })]);
    const revs = (await store.list({ limit: 200 })).items.map((i) => i.rev);
    expect(revs).toHaveLength(11);
    expect(new Set(revs).size).toBe(11);
    expect(Math.max(...revs)).toBe(12);
  });
});

describe("D1: списъкът за панела", () => {
  const seed: NewInquiry[] = [
    sample(1, { createdAt: "2026-12-01T08:00:00.000Z", source: "product", customer: { name: "Мария Тестова", phone: "+359885000011", email: "", preferredContact: "phone" } }),
    sample(2, { createdAt: "2026-12-03T22:30:00.000Z", source: "general" }), // вече 4 декември в София
    sample(3, { createdAt: "2026-12-04T09:00:00.000Z", source: "callback", items: [{ productCode: "ABC-777", name: "Друг продукт", verified: true }] }),
    sample(4, { createdAt: "2026-12-07T09:00:00.000Z", source: "product" }),
    sample(5, { createdAt: "2026-12-08T09:00:00.000Z", source: "project" }),
    sample(6, { createdAt: "2026-12-08T09:00:00.000Z", source: "general" }),
  ];

  async function seeded() {
    const { db, store } = setup();
    for (const inquiry of seed) await store.create(inquiry);
    await store.updateStatus(idOf(2), "seen", { actor: "agent" });
    await store.updateStatus(idOf(3), "closed", { actor: "admin:u-owner" });
    await store.assign(idOf(4), "u-sales", { actor: "admin:u-owner" });
    await store.assign(idOf(5), "u-sales", { actor: "admin:u-owner" });
    await store.assign(idOf(5), null, { actor: "admin:u-owner" });
    const all = (await store.list({ limit: 200 })).items;
    return { db, store, all };
  }

  const queries: [string, AdminInquiryQuery][] = [
    ["без филтри", {}],
    ["статус", { status: "new" }],
    ["активни", { status: "active" }],
    ["приключени", { status: "closed" }],
    ["източник", { source: "product" }],
    ["отговорник", { assignee: "u-sales" }],
    ["без отговорник", { assignee: "none" }],
    ["от дата (по софийско време)", { from: "2026-12-04" }],
    ["до дата (по софийско време)", { to: "2026-12-03" }],
    ["един ден", { from: "2026-12-04", to: "2026-12-04" }],
    ["търсене по име", { search: "мария" }],
    ["търсене по телефон", { search: "0885 000 011" }],
    ["търсене по код на продукт", { search: "abc-777" }],
    ["търсене по номер", { search: "000004" }],
    ["търсене с филтър", { search: "тест", status: "active", source: "general" }],
    ["просрочени", { overdue: { now: "2026-12-08T12:00:00.000Z", hours: 24 } }],
    ["просрочени с друг статус не излизат", { status: "seen", overdue: { now: "2026-12-08T12:00:00.000Z", hours: 24 } }],
    ["страница", { limit: 2, offset: 1 }],
    ["страница с търсене", { search: "тест", limit: 2, offset: 2 }],
    ["страница след края", { limit: 5, offset: 50 }],
  ];

  it.each(queries)("%s: същите редове, в същия ред и със същия брой като правилата в admin-list.ts", async (_name, query) => {
    const { store, all } = await seeded();
    const expected = filterAdminInquiries(all, query);
    const offset = query.offset ?? 0;
    const got = await store.adminList(query);
    expect(got.total).toBe(expected.length);
    expect(got.rows).toEqual(expected.slice(offset, offset + (query.limit ?? 25)));
  });

  it("най-новите първи; при еднакъв час по-късно промененият е първи", async () => {
    const { store } = await seeded();
    expect((await store.adminList({})).rows.map((i) => i.id)).toEqual([6, 5, 4, 3, 2, 1].map(idOf));
  });

  it("без търсене страницата се взима от базата: чете се само тя, не цялата таблица", async () => {
    const { db, store } = await seeded();
    db.takeQueryCount();
    const page = await store.adminList({ status: "active", limit: 2 });
    expect([page.rows.length, page.total]).toEqual([2, 5]);
    expect(db.takeQueryCount()).toBe(2);
  });
});

describe("D1: схемата пази правилата и без кода", () => {
  it("номерът, ключът срещу повторение и rev са уникални; непознат статус не влиза", async () => {
    const { db, store } = setup();
    await store.create(sample(1));
    const insert = (over: Record<string, string | number>) => {
      const row = { id: idOf(2), number: "Z-2026-000002", idempotency_key: "other-key", rev: 2, status: "new", ...over };
      db.raw
        .prepare(
          `INSERT INTO inquiries (id, number, idempotency_key, rev, created_at, created_day, updated_at, source, status, payload, last_write)
           VALUES (?, ?, ?, ?, '2026-12-08T09:00:00.000Z', '2026-12-08', '2026-12-08T09:00:00.000Z', 'general', ?, '{}', 'test')`,
        )
        .run(row.id, row.number, row.idempotency_key, row.rev, row.status);
    };
    expect(() => insert({ number: "Z-2026-000001" })).toThrow(/UNIQUE constraint failed: inquiries\.number/);
    expect(() => insert({ idempotency_key: sample(1).idempotencyKey })).toThrow(/UNIQUE constraint failed: inquiries\.idempotency_key/);
    expect(() => insert({ rev: 1 })).toThrow(/UNIQUE constraint failed: inquiries\.rev/);
    expect(() => insert({ status: "deleted" })).toThrow(/CHECK constraint failed/);
    expect(() => insert({})).not.toThrow();
  });

  it("грешка по средата на създаването не оставя нищо: нито запис, нито изразходван номер", async () => {
    const { db, store } = setup();
    await store.create(sample(1));
    // същото id с друг ключ: вмъкването на реда се отказва и цялата транзакция се връща
    await expect(store.create(sample(1, { idempotencyKey: "another-key-00000001" }))).rejects.toThrow();
    expect(count(db, "inquiries")).toBe(1);
    expect(count(db, "inquiry_status_history")).toBe(1);
    expect((await store.create(sample(2))).inquiry).toMatchObject({ number: "Z-2026-000002", rev: 2 });
  });

  it("повторено изпращане не мести броячите и не добавя редове в историята", async () => {
    const { db, store } = setup();
    await store.create(sample(1));
    for (let i = 0; i < 3; i++) expect((await store.create(sample(1))).created).toBe(false);
    expect(db.raw.prepare("SELECT year, last_seq FROM inquiry_number_counters").all()).toEqual([{ year: "2026", last_seq: 1 }]);
    expect(db.raw.prepare("SELECT last_rev FROM inquiry_rev_counter").all()).toEqual([{ last_rev: 1 }]);
    expect(count(db, "inquiry_status_history")).toBe(1);
  });
});

describe("D1: брой заявки към базата за едно извикване", () => {
  it("създаване 5, четене 1, списък 1, статус 5, отговорник 4, бележка 2", async () => {
    const { db, store } = setup();
    const took = async (run: () => Promise<unknown>) => {
      db.takeQueryCount();
      await run();
      return db.takeQueryCount();
    };
    expect(await took(() => store.create(sample(1)))).toBe(5);
    expect(await took(() => store.create(sample(1)))).toBe(5);
    for (let n = 2; n <= 30; n++) await store.create(sample(n));
    expect(await took(() => store.getById(idOf(1)))).toBe(1);
    expect(await took(() => store.list({ limit: 200 }))).toBe(1);
    expect(await took(() => store.updateStatus(idOf(1), "seen", { actor: "agent" }))).toBe(5);
    // повторена смяна: само четенето
    expect(await took(() => store.updateStatus(idOf(1), "seen", { actor: "agent" }))).toBe(1);
    expect(await took(() => store.assign(idOf(1), "u-sales", { actor: "admin:u-owner" }))).toBe(4);
    expect(await took(() => store.addNote(idOf(1), { authorId: "u-sales", text: "x" }))).toBe(2);
  });

  it("списъкът по курсор и четенето по id ползват индекс, не обхождат таблицата", async () => {
    const { db } = setup();
    const plan = (sql: string) => (db.raw.prepare(`EXPLAIN QUERY PLAN ${sql}`).all() as { detail: string }[]).map((r) => r.detail).join(" | ");
    expect(plan("SELECT id FROM inquiries i WHERE i.rev > 5 ORDER BY i.rev LIMIT 51")).toMatch(/SEARCH i USING .*INDEX .*\(rev>\?\)/);
    expect(plan("SELECT id FROM inquiries i WHERE i.id = 'x'")).toMatch(/SEARCH i USING .*INDEX/);
    expect(plan("SELECT id FROM inquiries i WHERE i.idempotency_key = 'x'")).toMatch(/SEARCH i USING .*INDEX/);
    expect(plan("SELECT id FROM inquiries i WHERE i.status = 'new' ORDER BY i.created_at DESC, i.rev DESC LIMIT 25")).toMatch(/SEARCH i USING .*INDEX inquiries_status_created/);
    expect(plan("SELECT id FROM inquiries i ORDER BY i.created_at DESC, i.rev DESC LIMIT 25")).toMatch(/SCAN i USING .*INDEX inquiries_created/);
    expect(plan("SELECT status FROM inquiry_status_history h WHERE h.inquiry_id = 'x'")).toMatch(/SEARCH h USING .*INDEX/);
  });
});

/* ───────────────────────── Адресите на агента върху D1 ───────────────────────── */

const pullKey: AgentKey = { id: "pull-test-current", secret: "TEST-ONLY-NOT-A-SECRET-pull-current" };
const secrets: AcceptedAgentSecrets = { pull: [pullKey], push: [{ id: "push-test-current", secret: "TEST-ONLY-NOT-A-SECRET-push-current" }] };
const NOW = new Date("2026-12-08T10:00:00.000Z");
const nowSec = Math.floor(NOW.getTime() / 1000);
const enc = new TextEncoder();
const cloudflareContext = Symbol.for("__cloudflare-context__");
const globals = globalThis as Record<symbol, unknown>;

let tick = 0;
function signed(method: string, target: string, body = "", timestamp = nowSec - 100 + (tick = (tick + 1) % 200)): Request {
  const headers = signAgentRequest({ method, path: target, body: enc.encode(body) }, pullKey, timestamp);
  return new Request(`http://localhost:3000${target}`, {
    method,
    headers: { ...headers, "x-forwarded-for": "203.0.113.5", ...(body ? { "Content-Type": "application/json", "Content-Length": String(enc.encode(body).byteLength) } : {}) },
    ...(body ? { body } : {}),
  });
}

describe("D1: кое хранилище избира работещият сайт", () => {
  afterEach(() => {
    delete globals[cloudflareContext];
    vi.unstubAllEnvs();
  });

  it("с връзка DB: хранилището, защитата от повторение и ограничението са в D1; без нея всичко е както досега", async () => {
    vi.stubEnv("INQUIRY_LOCAL_STORE", "D:/dev-cache/tmp/m2-d1-runtime-test/never-written.json");
    expect(inquiryStoreOrNull()?.kind).toBe("local");
    vi.stubEnv("NODE_ENV", "production");
    expect(inquiryStoreOrNull()).toBeNull();

    // връзката се търси при всяко извикване: появи ли се, следващото извикване я ползва
    const db = createSqliteD1();
    globals[cloudflareContext] = { env: { DB: db } };
    const store = inquiryStoreOrNull();
    expect(store?.kind).toBe("d1");
    for (let n = 1; n <= 3; n++) await store!.create(sample(n));

    const deps: AgentHttpDeps = { secrets: () => secrets, store, replay: agentReplay, limiter: agentLimiter, now: () => NOW };
    db.takeQueryCount();
    const listed = await serveAgentInquiries(signed("GET", `${agentInquiriesPath}?limit=2`), deps);
    // ограничение 2 + повторение 2 + списък 1
    expect(db.takeQueryCount()).toBe(5);
    expect(listed.status).toBe(200);
    const page = (await listed.json()) as { items: Inquiry[]; cursor: string; hasMore: boolean };
    expect(page.items.map((i) => i.number)).toEqual(["Z-2026-000001", "Z-2026-000002"]);
    expect([page.cursor, page.hasMore]).toEqual(["r2", true]);

    const body = JSON.stringify({ status: "seen" });
    const changed = await serveAgentInquiries(signed("POST", `${agentInquiriesPath}/${idOf(3)}/status`, body), deps);
    // ограничение 2 + повторение 2 + смяна на статуса 5
    expect(db.takeQueryCount()).toBe(9);
    expect(changed.status).toBe(200);
    expect(await changed.json()).toMatchObject({ changed: true, inquiry: { id: idOf(3), status: "seen" } });
    const next = (await (await serveAgentInquiries(signed("GET", `${agentInquiriesPath}?cursor=${page.cursor}`), deps)).json()) as { items: Inquiry[] };
    expect(next.items.map((i) => [i.id, i.status])).toEqual([[idOf(3), "seen"]]);

    // същата подписана заявка втори път: отказът идва от таблицата в базата
    const replayed = () => signed("GET", agentInquiriesPath, "", nowSec - 250);
    expect((await serveAgentInquiries(replayed(), deps)).status).toBe(200);
    expect((await serveAgentInquiries(replayed(), deps)).status).toBe(401);
    expect(count(db, "agent_replay")).toBe(4);
    expect(db.raw.prepare("SELECT key, count FROM rate_limits").all()).toEqual([{ key: "agent|agent:203.0.113.5", count: 5 }]);

    delete globals[cloudflareContext];
    expect(inquiryStoreOrNull()).toBeNull();
  });
});
