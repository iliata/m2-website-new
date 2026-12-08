/**
 * Списъкът на запитванията за панела (M4): филтри, търсене, подредба, страници и „чака твърде дълго“ с подаден
 * часовник. Данните са измислени.
 */
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { filterAdminInquiries, inquiryAge, isOverdueNew, matchesAdminSearch, overdueNewHours, responseDueAt, responseTarget } from "./admin-list";
import { createLocalInquiryStore } from "./local-store";
import type { NewInquiry } from "./store";
import type { Inquiry } from "./types";

const base = (n: number, extra: Partial<Inquiry> = {}): Inquiry => ({
  id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  number: `Z-2026-${String(n).padStart(6, "0")}`,
  createdAt: `2026-12-0${n}T09:00:00.000Z`,
  updatedAt: `2026-12-0${n}T09:00:00.000Z`,
  rev: n,
  source: "product",
  locale: "bg",
  sourcePage: "/podove/laminat/test",
  pro: false,
  customer: { name: `Тест Клиент ${n}`, phone: `+35988500000${n}`, email: `klient${n}@primer.test`, preferredContact: "any" },
  consent: { given: true, policyVersion: "test", timestamp: `2026-12-0${n}T09:00:00.000Z` },
  items: [{ productCode: `TEST-00${n}`, name: "Тестов продукт", verified: true }],
  message: "",
  status: "new",
  statusHistory: [{ status: "new", at: `2026-12-0${n}T09:00:00.000Z`, actor: "site" }],
  agentRefs: {},
  idempotencyKey: `list-key-${String(n).padStart(8, "0")}`,
  ...extra,
});

const all: Inquiry[] = [
  base(1),
  base(2, { status: "seen", source: "general", customer: { name: "Мария Пробна", phone: "+359887123456", email: "", preferredContact: "phone" } }),
  base(3, { status: "offer_created", source: "visualizer_room", agentRefs: { bizzioOfferNumber: "OF-77" }, items: [{ productCode: "6965283119737864212", name: "Oak Urban", verified: true }, { productCode: null, name: "нещо", verified: false }] }),
  base(4, { status: "closed", source: "my_room", items: [] }),
  // късно вечерта на 4-ти по UTC е вече 5-ти в София
  base(5, { createdAt: "2026-12-04T22:30:00.000Z" }),
];
const ids = (rows: Inquiry[]) => rows.map((r) => Number(r.id.slice(-2)));

describe("филтри и подредба", () => {
  it("без филтри: всички, най-новите първи", () => {
    expect(ids(filterAdminInquiries(all, {}))).toEqual([5, 4, 3, 2, 1]);
  });

  it("по статус и по източник", () => {
    expect(ids(filterAdminInquiries(all, { status: "new" }))).toEqual([5, 1]);
    expect(ids(filterAdminInquiries(all, { status: "offer_created" }))).toEqual([3]);
    expect(ids(filterAdminInquiries(all, { source: "general" }))).toEqual([2]);
    expect(ids(filterAdminInquiries(all, { status: "new", source: "general" }))).toEqual([]);
  });

  it("по дата: денят е по софийско време, включително двата края", () => {
    expect(ids(filterAdminInquiries(all, { from: "2026-12-03", to: "2026-12-04" }))).toEqual([4, 3]);
    expect(ids(filterAdminInquiries(all, { from: "2026-12-05" }))).toEqual([5]);
    expect(ids(filterAdminInquiries(all, { to: "2026-12-01" }))).toEqual([1]);
  });

  it("при еднакъв час по-късно промененият е първи", () => {
    const same = [base(1, { rev: 3 }), base(1, { id: "00000000-0000-4000-8000-000000000009", rev: 7 })];
    expect(filterAdminInquiries(same, {}).map((r) => r.rev)).toEqual([7, 3]);
  });
});

describe("търсене по име, телефон и код на продукт", () => {
  it("име: част от името, без значение на главните букви", () => {
    expect(ids(filterAdminInquiries(all, { search: "мария" }))).toEqual([2]);
    expect(ids(filterAdminInquiries(all, { search: "  ПРОБНА " }))).toEqual([2]);
  });

  it("телефон: с интервали, с 0 или с +359", () => {
    for (const q of ["0887 123 456", "+359887123456", "887123", "+359 887 12 34 56"]) expect(ids(filterAdminInquiries(all, { search: q })), q).toEqual([2]);
    // под три цифри не е номер
    expect(matchesAdminSearch(all[1], "88")).toBe(false);
  });

  it("код на продукт: целият или част от него", () => {
    expect(ids(filterAdminInquiries(all, { search: "6965283119737864212" }))).toEqual([3]);
    expect(ids(filterAdminInquiries(all, { search: "test-001" }))).toEqual([1]);
    expect(ids(filterAdminInquiries(all, { search: "няма такова" }))).toEqual([]);
  });

  it("номер на запитването: целият, с малки букви или само поредната част", () => {
    expect(ids(filterAdminInquiries(all, { search: "Z-2026-000003" }))).toEqual([3]);
    expect(ids(filterAdminInquiries(all, { search: " z-2026-000004 " }))).toEqual([4]);
    expect(ids(filterAdminInquiries(all, { search: "000005" }))).toEqual([5]);
    expect(ids(filterAdminInquiries(all, { search: "Z-2026-000099" }))).toEqual([]);
    // под три знака не е номер
    expect(matchesAdminSearch(all[0], "z-")).toBe(false);
  });

  it("не търси в имейла и в съобщението", () => {
    expect(ids(filterAdminInquiries(all, { search: "klient1@primer.test" }))).toEqual([]);
  });
});

describe("чака твърде дълго (с подаден часовник)", () => {
  const inquiry = base(1);
  it("ново и по-старо от прага се оцветява; точно на прага още не", () => {
    expect(isOverdueNew(inquiry, new Date("2026-12-02T09:00:00.000Z"))).toBe(false);
    expect(isOverdueNew(inquiry, new Date("2026-12-02T09:00:01.000Z"))).toBe(true);
    expect(isOverdueNew(inquiry, new Date("2026-12-01T11:00:01.000Z"), 2)).toBe(true);
  });

  it("щом статусът вече не е „ново“, не се оцветява", () => {
    expect(isOverdueNew({ ...inquiry, status: "seen" }, new Date("2026-12-20T09:00:00.000Z"))).toBe(false);
    expect(isOverdueNew({ ...inquiry, status: "closed" }, new Date("2026-12-20T09:00:00.000Z"))).toBe(false);
  });

  it("прагът се чете от средата, с временна стойност 24 часа", () => {
    expect(overdueNewHours({})).toBe(24);
    expect(overdueNewHours({ M2_INQUIRY_OVERDUE_HOURS: "48" })).toBe(48);
    expect(overdueNewHours({ M2_INQUIRY_OVERDUE_HOURS: "-3" })).toBe(24);
    expect(overdueNewHours({ M2_INQUIRY_OVERDUE_HOURS: "скоро" })).toBe(24);
  });

  it("възрастта: минути, часове, дни", () => {
    expect(inquiryAge(inquiry.createdAt, new Date("2026-12-01T09:25:00.000Z"))).toEqual({ value: 25, unit: "minute" });
    expect(inquiryAge(inquiry.createdAt, new Date("2026-12-02T14:00:00.000Z"))).toEqual({ value: 29, unit: "hour" });
    expect(inquiryAge(inquiry.createdAt, new Date("2026-12-04T10:00:00.000Z"))).toEqual({ value: 3, unit: "day" });
    expect(inquiryAge(inquiry.createdAt, new Date("2026-12-01T08:00:00.000Z"))).toEqual({ value: 0, unit: "minute" });
  });
});

describe("отговорник, „в работа“ и просрочени", () => {
  const rows: Inquiry[] = [
    base(1, { assigneeId: "u-sales" }),
    base(2, { status: "seen", assigneeId: "u-owner" }),
    base(3, { status: "converted", assigneeId: "u-sales" }),
    base(4, { status: "closed" }),
    base(5),
  ];
  it("по отговорник и без отговорник", () => {
    expect(ids(filterAdminInquiries(rows, { assignee: "u-sales" }))).toEqual([3, 1]);
    expect(ids(filterAdminInquiries(rows, { assignee: "none" }))).toEqual([5, 4]);
  });

  it("„в работа“ изключва продадените и приключените", () => {
    expect(ids(filterAdminInquiries(rows, { status: "active" }))).toEqual([5, 2, 1]);
    expect(ids(filterAdminInquiries(rows, { status: "active", assignee: "u-sales" }))).toEqual([1]);
  });

  it("просрочени: още „Ново“ след срока, по подаден часовник", () => {
    const overdue = { now: "2026-12-05T10:00:00.000Z", hours: 24 };
    expect(ids(filterAdminInquiries(rows, { overdue }))).toEqual([1]);
    // 5-ото е получено в събота: срокът му е понеделник по същото време, не неделя
    expect(ids(filterAdminInquiries(rows, { overdue: { now: "2026-12-06T09:00:01.000Z", hours: 24 } }))).toEqual([1]);
    expect(ids(filterAdminInquiries(rows, { overdue: { now: "2026-12-07T09:00:01.000Z", hours: 24 } }))).toEqual([5, 1]);
    expect(ids(filterAdminInquiries(rows, { overdue, assignee: "none" }))).toEqual([]);
  });
});

describe("срок за първа реакция (с подаден часовник)", () => {
  const inquiry = base(1);
  const reacted = (at: string) => ({ ...inquiry, statusHistory: [...inquiry.statusHistory, { status: "seen" as const, at, actor: "agent" as const }] });

  it("чака: срокът е получаването плюс часовете", () => {
    expect(responseTarget(inquiry, new Date("2026-12-01T12:00:00.000Z"), 24)).toMatchObject({ state: "pending", dueAt: "2026-12-02T09:00:00.000Z" });
    expect(responseTarget(inquiry, new Date("2026-12-01T12:00:00.000Z"), 2)).toMatchObject({ state: "overdue", dueAt: "2026-12-01T11:00:00.000Z" });
  });

  it("точно на срока още не е просрочено; след него е", () => {
    expect(responseTarget(inquiry, new Date("2026-12-02T09:00:00.000Z"), 24).state).toBe("pending");
    expect(responseTarget(inquiry, new Date("2026-12-02T09:00:01.000Z"), 24).state).toBe("overdue");
  });

  it("един работен ден: събота и неделя не се броят", () => {
    const due = (createdAt: string) => new Date(responseDueAt(createdAt)).toISOString();
    expect(due("2026-12-03T13:00:00.000Z")).toBe("2026-12-04T13:00:00.000Z"); // четвъртък → петък
    expect(due("2026-12-04T13:00:00.000Z")).toBe("2026-12-07T13:00:00.000Z"); // петък → понеделник
    expect(due("2026-12-05T09:00:00.000Z")).toBe("2026-12-07T09:00:00.000Z"); // събота → понеделник
    expect(due("2026-12-06T09:00:00.000Z")).toBe("2026-12-07T09:00:00.000Z"); // неделя → понеделник
    // късно вечерта в петък по UTC е вече събота в София
    expect(due("2026-12-04T22:30:00.000Z")).toBe("2026-12-06T22:30:00.000Z");
    const friday = { ...inquiry, createdAt: "2026-12-04T13:00:00.000Z" };
    expect(responseTarget(friday, new Date("2026-12-06T13:00:00.000Z")).state).toBe("pending");
    expect(isOverdueNew(friday, new Date("2026-12-07T13:00:00.000Z"))).toBe(false);
    expect(isOverdueNew(friday, new Date("2026-12-07T13:00:01.000Z"))).toBe(true);
  });

  it("първата смяна след „Ново“ е реакцията: в срок или след срока, без значение колко е часът сега", () => {
    const late = new Date("2026-12-20T09:00:00.000Z");
    expect(responseTarget(reacted("2026-12-01T10:00:00.000Z"), late, 24)).toMatchObject({ state: "met", respondedAt: "2026-12-01T10:00:00.000Z" });
    expect(responseTarget(reacted("2026-12-03T10:00:00.000Z"), late, 24)).toMatchObject({ state: "late", respondedAt: "2026-12-03T10:00:00.000Z" });
  });
});

describe("страниците в хранилището за разработка", () => {
  it("връща страницата и общия брой", async () => {
    const store = createLocalInquiryStore(path.join(mkdtempSync(path.join(tmpdir(), "m2-admin-list-")), "inquiries.json"));
    for (const inquiry of all) {
      const fresh: Partial<typeof inquiry> = { ...inquiry };
      delete fresh.rev;
      await store.create(fresh as NewInquiry);
    }
    const first = await store.adminList({ limit: 2 });
    expect([ids(first.rows), first.total]).toEqual([[5, 4], 5]);
    const second = await store.adminList({ limit: 2, offset: 2 });
    expect(ids(second.rows)).toEqual([3, 2]);
    const last = await store.adminList({ limit: 2, offset: 4 });
    expect(ids(last.rows)).toEqual([1]);
    const filtered = await store.adminList({ status: "new", limit: 1 });
    expect([ids(filtered.rows), filtered.total]).toEqual([[5], 2]);
  });
});
