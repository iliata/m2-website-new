import { describe, expect, it } from "vitest";
import { customerCopy, type CopyShowroom } from "./customer-copy";
import type { Inquiry } from "./types";

/** ТЕСТОВИ ДАННИ: клиентът, продуктите и кодовете са измислени */
const showroom: CopyShowroom = { name: "Тестов шоурум", address: "София, бул. Тестов 1 (срещу теста)", phone: "+359 885 00 00 00", email: "shourum@primer.test" };

const inquiry = (extra: Partial<Inquiry> = {}): Inquiry => ({
  id: "00000000-0000-4000-8000-000000000001",
  number: "Z-2026-000123",
  createdAt: "2026-12-08T09:00:00.000Z",
  updatedAt: "2026-12-08T09:00:00.000Z",
  rev: 1,
  source: "my_room",
  locale: "bg",
  sourcePage: "/moyata-staya",
  pro: false,
  customer: { name: "Тест Клиент", phone: "+359885000001", email: "klient@primer.test", preferredContact: "any" },
  consent: { given: true, policyVersion: "test", timestamp: "2026-12-08T09:00:00.000Z" },
  items: [
    { productCode: "TEST-FLOOR-001", name: "Тестов ламинат Дъб", verified: true, quantity: 24.5, unit: "m2" },
    { productCode: "000TEST-WALL", name: "Тестов стенен панел", verified: true, surface: "wall" },
    { productCode: null, name: "нещо от браузъра", verified: false },
  ],
  areaM2: 24.5,
  message: "Колко струва? Видях го за 24,90 € на сайта, дайте ми отстъпка до 19,90 лв.",
  status: "new",
  statusHistory: [{ status: "new", at: "2026-12-08T09:00:00.000Z", actor: "site" }],
  agentRefs: { bizzioOfferNumber: "OF-2026-17" },
  assigneeId: "u-sales",
  notes: [{ id: "n1", at: "2026-12-08T10:00:00.000Z", authorId: "u-sales", text: "вътрешна бележка: клиентът иска отстъпка 10%" }],
  idempotencyKey: "copy-key-000000000001",
  ...extra,
});

/** всичко, което прилича на цена: валута, сума с валута, думата „цена“ */
const pricey = /€|\bEUR\b|\bBGN\b|лв\.?|\bцен[аи]\b|\d+[.,]\d{2}\s*(€|лв|eur|bgn)/i;

describe("копието до клиента", () => {
  it("носи номера, продуктите с код и име, какво следва и контактите на шоурума", () => {
    const copy = customerCopy(inquiry(), showroom);
    expect(copy.subject).toBe("Запитване Z-2026-000123 — М2 Флорингс");
    for (const body of [copy.text, copy.html]) {
      expect(body).toContain("Z-2026-000123");
      expect(body).toContain("Тест Клиент");
      expect(body).toContain("Тестов ламинат Дъб (код TEST-FLOOR-001), 24,5 м²");
      expect(body).toContain("Тестов стенен панел (код 000TEST-WALL)");
      // ненамерен продукт: без името от браузъра (DECISIONS.md № 38)
      expect(body).not.toContain("нещо от браузъра");
      expect(body).toContain("продукт, който ще уточним заедно");
      expect(body).toContain("Какво следва");
      expect(body).toContain("до един работен ден");
      expect(body).toContain("Тестов шоурум");
      expect(body).toContain("София, бул. Тестов 1 (срещу теста)");
      expect(body).toContain("+359 885 00 00 00");
      expect(body).toContain("shourum@primer.test");
    }
  });

  it("„Моят проект“: продуктите са по стаи, с кодовете, в текста и в HTML", () => {
    const copy = customerCopy(
      inquiry({
        source: "project",
        areaM2: undefined,
        items: [
          { productCode: "TEST-FLOOR-001", name: "Тестов ламинат Дъб", verified: true, room: "kuhnya" },
          { productCode: "000TEST-WALL", name: "Тестов стенен панел", verified: true, room: "hol" },
          { productCode: "TEST-DOOR-003", name: "Тестова врата", verified: true },
        ],
      }),
      showroom,
    );
    expect(copy.text).toContain("Хол:\n- Тестов стенен панел (код 000TEST-WALL)\nКухня:\n- Тестов ламинат Дъб (код TEST-FLOOR-001)\nБез избрана стая:\n- Тестова врата (код TEST-DOOR-003)");
    expect(copy.html).toContain("<p>Хол</p><ul><li>Тестов стенен панел (код 000TEST-WALL)</li></ul>");
    expect(copy.html).toContain("<p>Кухня</p>");
    expect(copy.text + copy.html).not.toMatch(/hol|kuhnya/);
  });

  it("няма цени: нито в шаблона, нито от съобщението на клиента", () => {
    for (const source of ["product", "visualizer_room", "my_room", "general", "callback", "project"] as const) {
      const copy = customerCopy(inquiry({ source }), showroom);
      for (const body of [copy.subject, copy.text, copy.html]) {
        expect(body, source).not.toMatch(pricey);
        expect(body, source).not.toContain("24,90");
        expect(body, source).not.toContain("19,90");
        expect(body, source).not.toContain("отстъпка");
      }
    }
  });

  it("няма вътрешни данни: бележки, отговорник, статус, оферта, ключ", () => {
    const copy = customerCopy(inquiry(), showroom);
    for (const body of [copy.text, copy.html]) {
      for (const hidden of ["вътрешна бележка", "u-sales", "OF-2026-17", "copy-key", "00000000-0000-4000-8000", "Колко струва"]) expect(body).not.toContain(hidden);
    }
  });

  it("текст от клиента не влиза; каквото влиза, е екранирано в HTML", () => {
    const copy = customerCopy(
      inquiry({
        customer: { name: '<script>alert("x")</script>\nВтори ред', phone: "", email: "x@primer.test", preferredContact: "email" },
        items: [
          { productCode: null, name: '<img src=x onerror="alert(1)"> & <b>', verified: false },
          { productCode: "TEST-1", name: "Каталог <b> & Ко", verified: true },
        ],
      }),
      showroom,
    );
    expect(copy.html + copy.text).not.toMatch(/<script|<img|onerror=|alert/i);
    // името не прилича на име: поздравът е без него (DECISIONS.md № 38)
    expect(copy.text.startsWith("Здравейте,\n")).toBe(true);
    expect(copy.html).toContain("Каталог &lt;b&gt; &amp; Ко");
  });

  it("„Обадете ми се“: казва, че ще се обадим, и удобното време; без продукти има ясен ред", () => {
    const copy = customerCopy(inquiry({ source: "callback", items: [], areaM2: undefined, preferredTime: "afternoon", customer: { name: "", phone: "+359885000007", email: "", preferredContact: "phone" } }), { ...showroom, address: null, email: null });
    expect(copy.text.startsWith("Здравейте,\n")).toBe(true);
    expect(copy.text).toContain("Поискахте да Ви се обадим.");
    expect(copy.text).toContain("Удобно време: следобед, от 12 до 17 ч.");
    expect(copy.text).toContain("Не сте избрали продукти");
    expect(copy.text).not.toContain("Имейл:");
    expect(copy.html).not.toContain("<ul>");
  });
});
