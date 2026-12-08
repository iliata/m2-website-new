import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createSqliteD1 } from "@/lib/storage/sqlite-d1";
import { createD1InquiryStore } from "./d1-store";
import { createLocalInquiryStore } from "./local-store";
import { formatInquiryNumber, inquiryNumberPattern, inquiryYear, issueInquiryNumber } from "./number";
import { clientIp, createMemoryRateLimiter } from "./rate-limit";
import { allowedTransitions, canTransition, InvalidCursorError, type InquiryStore, type NewInquiry } from "./store";
import { inquiryStatuses } from "./types";

const tempFile = () => path.join(mkdtempSync(path.join(tmpdir(), "m2-inq-")), "inquiries.json");

/** Измислено запитване за тестовете: няма истински клиент, кодът е тестов */
const sample = (n: number, key = `test-key-${String(n).padStart(8, "0")}`): NewInquiry => ({
  id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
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
  idempotencyKey: key,
});

function clockFrom(start: string) {
  let t = new Date(start).getTime();
  return () => new Date((t += 1000));
}

/**
 * Едни и същи тестове за всяко изпълнение на хранилището. `open()` прави ново празно хранилище и връща как се
 * отваря още един екземпляр върху него (два екземпляра са като два процеса, съответно две заявки към базата).
 */
const backends: { name: string; open: () => (clock?: () => Date) => InquiryStore }[] = [
  {
    name: "файлът за разработка",
    open: () => {
      const file = tempFile();
      return (clock) => createLocalInquiryStore(file, clock);
    },
  },
  {
    // истинската схема от migrations/ върху SQLite в паметта (lib/storage/sqlite-d1.ts)
    name: "D1",
    open: () => {
      const db = createSqliteD1();
      return (clock) => createD1InquiryStore(db, clock);
    },
  },
];

describe.each(backends)("хранилището на запитванията ($name)", ({ open }) => {
  const fresh = (clock?: () => Date) => open()(clock);

  it("create и getById: записът се връща с пореден rev", async () => {
    const store = fresh();
    const a = await store.create(sample(1));
    const b = await store.create(sample(2));
    expect(a).toMatchObject({ created: true, inquiry: { rev: 1 } });
    expect(b).toMatchObject({ created: true, inquiry: { rev: 2 } });
    expect(await store.getById(sample(2).id)).toEqual(b.inquiry);
    expect(await store.getById("няма-такъв")).toBeNull();
  });

  it("същият ключ никога не прави втори запис: връща се първият", async () => {
    const store = fresh();
    const first = await store.create(sample(1, "same-key-0000000001"));
    const again = await store.create({ ...sample(2, "same-key-0000000001"), message: "друг текст" });
    expect(again.created).toBe(false);
    expect(again.inquiry).toEqual(first.inquiry);
    expect((await store.list()).items).toHaveLength(1);
  });

  it("осем едновременни заявки с един ключ през два екземпляра (като два процеса): точно един запис", async () => {
    const instance = open();
    const a = instance();
    const b = instance();
    const results = await Promise.all(Array.from({ length: 8 }, (_, i) => (i % 2 ? a : b).create(sample(i + 1, "race-key-0000000001"))));
    expect(results.filter((r) => r.created)).toHaveLength(1);
    expect(new Set(results.map((r) => r.inquiry.id)).size).toBe(1);
    expect((await a.list()).items).toHaveLength(1);
  });

  it("номерът за клиента: Z-ГГГГ-000001, пореден за годината; повторена заявка връща същия номер", async () => {
    const store = fresh();
    const a = await store.create(sample(1));
    const b = await store.create(sample(2));
    const again = await store.create(sample(3, sample(1).idempotencyKey));
    const c = await store.create(sample(4));
    expect([a.inquiry.number, b.inquiry.number, c.inquiry.number]).toEqual(["Z-2026-000001", "Z-2026-000002", "Z-2026-000003"]);
    expect(again).toMatchObject({ created: false, inquiry: { number: "Z-2026-000001" } });
    expect((await store.getById(sample(2).id))?.number).toBe("Z-2026-000002");
    // смяната на статуса не пипа номера
    const seen = await store.updateStatus(sample(2).id, "seen", { actor: "agent" });
    expect(seen.ok && seen.inquiry.number).toBe("Z-2026-000002");
  });

  it("номерата са уникални при едновременно създаване: 40 различни запитвания през два екземпляра (като два процеса)", async () => {
    const instance = open();
    const a = instance();
    const b = instance();
    const results = await Promise.all(Array.from({ length: 40 }, (_, i) => (i % 2 ? a : b).create(sample(i + 1))));
    const numbers = results.map((r) => r.inquiry.number);
    expect(results.every((r) => r.created)).toBe(true);
    expect(new Set(numbers).size).toBe(40);
    // без пропуски: точно 000001–000040
    expect([...numbers].sort()).toEqual(Array.from({ length: 40 }, (_, i) => formatInquiryNumber("2026", i + 1)));
    expect((await a.list({ limit: 200 })).items.map((i) => i.number).sort()).toEqual([...numbers].sort());
  });

  it("всяка година започва от 000001; годината е по софийско време", async () => {
    const store = fresh();
    const at = (n: number, createdAt: string) => store.create({ ...sample(n), createdAt });
    const last = await at(1, "2026-12-31T21:59:59.000Z"); // 23:59 в София
    const first = await at(2, "2026-12-31T22:00:00.000Z"); // 00:00 на 1 януари в София
    const second = await at(3, "2027-01-02T10:00:00.000Z");
    expect([last.inquiry.number, first.inquiry.number, second.inquiry.number]).toEqual(["Z-2026-000001", "Z-2027-000001", "Z-2027-000002"]);
    expect(inquiryYear("2026-12-31T22:00:00.000Z")).toBe("2027");
  });

  it("списък по курсор: стабилен ред, без пропуски и без повторения, и когато междувременно идват нови", async () => {
    const store = fresh();
    for (let n = 1; n <= 5; n++) await store.create(sample(n));
    const p1 = await store.list({ limit: 2 });
    expect(p1.items.map((i) => i.rev)).toEqual([1, 2]);
    expect(p1.hasMore).toBe(true);
    // ново запитване между две страници не размества вече прочетеното
    await store.create(sample(6));
    const p2 = await store.list({ cursor: p1.cursor, limit: 2 });
    expect(p2.items.map((i) => i.rev)).toEqual([3, 4]);
    const p3 = await store.list({ cursor: p2.cursor, limit: 10 });
    expect(p3.items.map((i) => i.rev)).toEqual([5, 6]);
    expect(p3.hasMore).toBe(false);
    // краят: същият курсор се връща и се ползва при следващото теглене
    const end = await store.list({ cursor: p3.cursor });
    expect(end).toEqual({ items: [], cursor: p3.cursor, hasMore: false });
    // същата заявка втори път дава същото
    expect(await store.list({ limit: 2 })).toEqual(p1);
  });

  it("променено запитване идва отново след курсора, с нов rev", async () => {
    const store = fresh();
    for (let n = 1; n <= 3; n++) await store.create(sample(n));
    const all = await store.list();
    await store.updateStatus(sample(2).id, "seen", { actor: "agent" });
    const changed = await store.list({ cursor: all.cursor });
    expect(changed.items.map((i) => [i.id, i.status, i.rev])).toEqual([[sample(2).id, "seen", 4]]);
  });

  it("невалиден курсор се отказва", async () => {
    const store = fresh();
    await expect(store.list({ cursor: "abc" })).rejects.toBeInstanceOf(InvalidCursorError);
    await expect(store.list({ cursor: "r-1" })).rejects.toBeInstanceOf(InvalidCursorError);
  });

  it("целият път на статусите се пише в историята, с кой и кога", async () => {
    const store = fresh(clockFrom("2026-12-08T10:00:00.000Z"));
    const { inquiry } = await store.create(sample(1));
    await store.updateStatus(inquiry.id, "seen", { actor: "agent" });
    await store.updateStatus(inquiry.id, "claimed", { actor: "agent" });
    await store.updateStatus(inquiry.id, "offer_created", { actor: "agent", bizzioOfferNumber: "TEST-0000123" });
    const done = await store.updateStatus(inquiry.id, "converted", { actor: "agent", note: "тест" });
    expect(done).toMatchObject({ ok: true, changed: true, inquiry: { status: "converted", agentRefs: { bizzioOfferNumber: "TEST-0000123" } } });
    const saved = await store.getById(inquiry.id);
    expect(saved?.statusHistory.map((h) => [h.status, h.actor])).toEqual([
      ["new", "site"],
      ["seen", "agent"],
      ["claimed", "agent"],
      ["offer_created", "agent"],
      ["converted", "agent"],
    ]);
    expect(saved?.statusHistory[4]).toMatchObject({ at: "2026-12-08T10:00:04.000Z", note: "тест" });
    expect(saved?.updatedAt).toBe("2026-12-08T10:00:04.000Z");
  });

  it("повторена смяна към същия статус не пише нищо втори път", async () => {
    const store = fresh();
    const { inquiry } = await store.create(sample(1));
    const first = await store.updateStatus(inquiry.id, "seen", { actor: "agent" });
    const again = await store.updateStatus(inquiry.id, "seen", { actor: "agent" });
    expect(first).toMatchObject({ ok: true, changed: true });
    expect(again).toMatchObject({ ok: true, changed: false });
    const saved = await store.getById(inquiry.id);
    expect(saved?.statusHistory).toHaveLength(2);
    expect(saved?.rev).toBe(first.ok ? first.inquiry.rev : -1);
  });

  it("непозволен преход се отказва и не променя записа", async () => {
    const store = fresh();
    const { inquiry } = await store.create(sample(1));
    expect(await store.updateStatus(inquiry.id, "offer_created", { actor: "agent" })).toEqual({ ok: false, reason: "illegal", from: "new", to: "offer_created" });
    await store.updateStatus(inquiry.id, "closed", { actor: "agent" });
    expect(await store.updateStatus(inquiry.id, "seen", { actor: "agent" })).toEqual({ ok: false, reason: "illegal", from: "closed", to: "seen" });
    expect(await store.updateStatus("няма-такъв", "seen", { actor: "agent" })).toEqual({ ok: false, reason: "not_found" });
    expect((await store.getById(inquiry.id))?.statusHistory.map((h) => h.status)).toEqual(["new", "closed"]);
  });

  it("номерът на офертата се приема от offer_created нататък и не се презаписва", async () => {
    const store = fresh();
    const { inquiry } = await store.create(sample(1));
    const early = await store.updateStatus(inquiry.id, "seen", { actor: "agent", bizzioOfferNumber: "TEST-1" });
    expect(early.ok && early.inquiry.agentRefs).toEqual({});
    await store.updateStatus(inquiry.id, "claimed", { actor: "agent" });
    await store.updateStatus(inquiry.id, "offer_created", { actor: "agent" });
    // повторена заявка, този път с номера: допълва го, без нов ред в историята
    const withNumber = await store.updateStatus(inquiry.id, "offer_created", { actor: "agent", bizzioOfferNumber: "TEST-2" });
    expect(withNumber).toMatchObject({ ok: true, changed: true, inquiry: { agentRefs: { bizzioOfferNumber: "TEST-2" } } });
    const other = await store.updateStatus(inquiry.id, "offer_created", { actor: "agent", bizzioOfferNumber: "TEST-3" });
    expect(other).toMatchObject({ ok: true, changed: false, inquiry: { agentRefs: { bizzioOfferNumber: "TEST-2" } } });
    expect((await store.getById(inquiry.id))?.statusHistory).toHaveLength(4);
  });

});

describe("правилата без хранилище и старите файлове", () => {
  it("видът на номера: шест цифри, над милион не се реже", () => {
    expect(formatInquiryNumber("2026", 123)).toBe("Z-2026-000123");
    expect(formatInquiryNumber("2026", 1234567)).toBe("Z-2026-1234567");
    expect(inquiryNumberPattern.test("Z-2026-000123")).toBe(true);
    expect(inquiryNumberPattern.test("Z-26-123")).toBe(false);
    const counters = { "2026": 122 };
    expect(issueInquiryNumber(counters, "2026-06-01T10:00:00.000Z")).toBe("Z-2026-000123");
    expect(counters).toEqual({ "2026": 123 });
  });

  it("записи отпреди номерата получават номер по реда на създаването и новият продължава след тях", async () => {
    const file = tempFile();
    const store = createLocalInquiryStore(file);
    await store.create(sample(1));
    await store.create(sample(2));
    // стар файл: без номера и без броячи
    const old = JSON.parse(readFileSync(file, "utf8"));
    delete old.numbers;
    for (const i of old.inquiries) delete i.number;
    writeFileSync(file, JSON.stringify(old), "utf8");

    expect((await store.getById(sample(1).id))?.number).toBe("Z-2026-000001");
    expect((await store.getById(sample(2).id))?.number).toBe("Z-2026-000002");
    const next = await store.create(sample(3));
    expect(next.inquiry.number).toBe("Z-2026-000003");
    const saved = JSON.parse(readFileSync(file, "utf8"));
    expect(saved.numbers).toEqual({ "2026": 3 });
    expect(saved.inquiries.map((i: { number: string }) => i.number)).toEqual(["Z-2026-000001", "Z-2026-000002", "Z-2026-000003"]);
  });

  it("таблицата на преходите: само напред, „closed“ от всеки незавършен, крайните не мърдат", () => {
    expect(allowedTransitions).toEqual({
      new: ["seen", "closed"],
      seen: ["claimed", "closed"],
      claimed: ["offer_created", "closed"],
      offer_created: ["converted", "closed"],
      converted: [],
      closed: [],
    });
    for (const s of inquiryStatuses) expect(canTransition(s, "new")).toBe(false);
  });
});

describe("ограничение по адрес (в паметта)", () => {
  const at = (sec: number) => new Date(Date.UTC(2026, 11, 8, 9, 0, sec));

  it("пуска до лимита, после отказва и казва след колко секунди", () => {
    const limiter = createMemoryRateLimiter({ limit: 3, windowMs: 60_000 });
    expect([0, 1, 2].map((s) => limiter.hit("203.0.113.5", at(s)))).toEqual(Array(3).fill({ ok: true, retryAfterSec: 0 }));
    expect(limiter.hit("203.0.113.5", at(10))).toEqual({ ok: false, retryAfterSec: 50 });
  });

  it("адресите се броят отделно, а прозорецът се плъзга", () => {
    const limiter = createMemoryRateLimiter({ limit: 2, windowMs: 60_000 });
    limiter.hit("203.0.113.5", at(0));
    limiter.hit("203.0.113.5", at(30));
    expect(limiter.hit("203.0.113.5", at(40))).toMatchObject({ ok: false });
    expect(limiter.hit("203.0.113.6", at(40))).toMatchObject({ ok: true });
    // първият опит е излязъл от прозореца
    expect(limiter.hit("203.0.113.5", at(61))).toMatchObject({ ok: true });
  });

  it("отказаните опити не удължават забраната", () => {
    const limiter = createMemoryRateLimiter({ limit: 1, windowMs: 60_000 });
    limiter.hit("a", at(0));
    for (let s = 1; s < 59; s++) expect(limiter.hit("a", at(s))).toMatchObject({ ok: false });
    expect(limiter.hit("a", at(60))).toMatchObject({ ok: true });
  });

  it("адресът на клиента от заглавията", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "203.0.113.5, 10.0.0.1" }))).toBe("203.0.113.5");
    expect(clientIp(new Headers({ "x-real-ip": "203.0.113.7" }))).toBe("203.0.113.7");
    expect(clientIp(new Headers())).toBe("unknown");
  });
});
