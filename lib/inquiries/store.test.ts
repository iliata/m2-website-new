import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createLocalInquiryStore } from "./local-store";
import { clientIp, createMemoryRateLimiter } from "./rate-limit";
import { allowedTransitions, canTransition, InvalidCursorError, type NewInquiry } from "./store";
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

describe("хранилището на запитванията (файлът за разработка)", () => {
  it("create и getById: записът се връща с пореден rev", async () => {
    const store = createLocalInquiryStore(tempFile());
    const a = await store.create(sample(1));
    const b = await store.create(sample(2));
    expect(a).toMatchObject({ created: true, inquiry: { rev: 1 } });
    expect(b).toMatchObject({ created: true, inquiry: { rev: 2 } });
    expect(await store.getById(sample(2).id)).toEqual(b.inquiry);
    expect(await store.getById("няма-такъв")).toBeNull();
  });

  it("същият ключ никога не прави втори запис: връща се първият", async () => {
    const store = createLocalInquiryStore(tempFile());
    const first = await store.create(sample(1, "same-key-0000000001"));
    const again = await store.create({ ...sample(2, "same-key-0000000001"), message: "друг текст" });
    expect(again.created).toBe(false);
    expect(again.inquiry).toEqual(first.inquiry);
    expect((await store.list()).items).toHaveLength(1);
  });

  it("осем едновременни заявки с един ключ през два екземпляра (като два процеса): точно един запис", async () => {
    const file = tempFile();
    const a = createLocalInquiryStore(file);
    const b = createLocalInquiryStore(file);
    const results = await Promise.all(Array.from({ length: 8 }, (_, i) => (i % 2 ? a : b).create(sample(i + 1, "race-key-0000000001"))));
    expect(results.filter((r) => r.created)).toHaveLength(1);
    expect(new Set(results.map((r) => r.inquiry.id)).size).toBe(1);
    expect((await a.list()).items).toHaveLength(1);
  });

  it("списък по курсор: стабилен ред, без пропуски и без повторения, и когато междувременно идват нови", async () => {
    const store = createLocalInquiryStore(tempFile());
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
    const store = createLocalInquiryStore(tempFile());
    for (let n = 1; n <= 3; n++) await store.create(sample(n));
    const all = await store.list();
    await store.updateStatus(sample(2).id, "seen", { actor: "agent" });
    const changed = await store.list({ cursor: all.cursor });
    expect(changed.items.map((i) => [i.id, i.status, i.rev])).toEqual([[sample(2).id, "seen", 4]]);
  });

  it("невалиден курсор се отказва", async () => {
    const store = createLocalInquiryStore(tempFile());
    await expect(store.list({ cursor: "abc" })).rejects.toBeInstanceOf(InvalidCursorError);
    await expect(store.list({ cursor: "r-1" })).rejects.toBeInstanceOf(InvalidCursorError);
  });

  it("целият път на статусите се пише в историята, с кой и кога", async () => {
    const store = createLocalInquiryStore(tempFile(), clockFrom("2026-12-08T10:00:00.000Z"));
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
    const store = createLocalInquiryStore(tempFile());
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
    const store = createLocalInquiryStore(tempFile());
    const { inquiry } = await store.create(sample(1));
    expect(await store.updateStatus(inquiry.id, "offer_created", { actor: "agent" })).toEqual({ ok: false, reason: "illegal", from: "new", to: "offer_created" });
    await store.updateStatus(inquiry.id, "closed", { actor: "agent" });
    expect(await store.updateStatus(inquiry.id, "seen", { actor: "agent" })).toEqual({ ok: false, reason: "illegal", from: "closed", to: "seen" });
    expect(await store.updateStatus("няма-такъв", "seen", { actor: "agent" })).toEqual({ ok: false, reason: "not_found" });
    expect((await store.getById(inquiry.id))?.statusHistory.map((h) => h.status)).toEqual(["new", "closed"]);
  });

  it("номерът на офертата се приема от offer_created нататък и не се презаписва", async () => {
    const store = createLocalInquiryStore(tempFile());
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
