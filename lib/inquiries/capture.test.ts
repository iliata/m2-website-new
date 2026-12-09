import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { captureInquiry, type CaptureDeps, type ProductResolver } from "./capture";
import { toAgentInquiry } from "./agent-view";
import { customerCopy } from "./customer-copy";
import { createLocalInquiryStore } from "./local-store";
import { createMemoryRateLimiter } from "./rate-limit";

/**
 * ТЕСТОВИ ДАННИ. Продуктите, кодовете и старите id по-долу са измислени за теста: не са от каталога и не са
 * истинско съответствие „elem ↔ код“. Клиентите също са измислени.
 */
const fixtureCatalog = [
  { variantId: "item-900001", code: "TEST-FLOOR-001", name: "Тестов ламинат Дъб", legacyElem: "900001" },
  { variantId: "item-900002", code: "000TEST-WALL", name: "Тестов стенен панел", legacyElem: "900002" },
  { variantId: "item-900003", code: "TEST-DOOR-003", name: "Тестова врата" },
];
const resolveProduct: ProductResolver = async ({ code, variantId }) => {
  const found = fixtureCatalog.find((p) => (variantId && p.variantId === variantId) || (code && p.code === code));
  return found ? { code: found.code, name: found.name, ...(found.legacyElem ? { legacyElem: found.legacyElem } : {}) } : null;
};

function setup(limit = 100) {
  let n = 0;
  const store = createLocalInquiryStore(path.join(mkdtempSync(path.join(tmpdir(), "m2-cap-")), "inquiries.json"));
  const deps: CaptureDeps = {
    store,
    limiter: createMemoryRateLimiter({ limit, windowMs: 600_000 }),
    resolveProduct,
    policyVersion: "test-policy-1",
    now: () => new Date("2026-12-08T09:30:00.000Z"),
    newId: () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`,
  };
  const count = async () => (await store.list({ limit: 200 })).items.length;
  return { store, deps, count };
}

const ctx = { ip: "203.0.113.5" };
const contact = { name: "Тест Тестов", phone: "0885 000 001", email: "test@primer.test", consent: true };
const jpeg = `data:image/jpeg;base64,${Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]).toString("base64")}`;

/** Телата са същите, каквито праща формата (components/InquiryFields.tsx) от всеки вход */
const bodies = {
  product: {
    ...contact,
    source: "product",
    area: "24,5",
    message: "Имате ли го на склад?",
    products: [{ name: "име от браузъра", code: "TEST-FLOOR-001", href: "/podove/laminat/test" }],
    pictures: [],
    pro: false,
    page: "/podove/laminat/test",
    website: "",
    idempotencyKey: "key-product-00000001",
  },
  visualizer_room: {
    ...contact,
    source: "visualizer_room",
    area: "",
    message: "",
    products: [
      { name: "Тестов ламинат Дъб", code: "TEST-FLOOR-001", href: "/podove/x", image: "/x.jpg", price: "23,50 €/м²", surface: "floor" },
      { name: "Тестов стенен панел", code: "000TEST-WALL", href: "/steni/x", price: "41 €", surface: "wall" },
      { name: "Тестова врата", code: "TEST-DOOR-003", surface: "door" },
    ],
    visualizer: { savedRoomId: "mabc123def456", roomId: "hol", roomLabel: "Хол" },
    pictures: [jpeg],
    pro: false,
    page: "/moyata-staya?staya=mabc123def456&snimka=1",
    website: "",
    idempotencyKey: "key-room-0000000001",
  },
  my_room: {
    ...contact,
    source: "my_room",
    area: "60",
    message: "",
    products: [
      { name: "Запазен със сърце", href: "/podove/x", variantId: "item-900002" },
      { name: "Продукт, който вече го няма", href: "/podove/y", variantId: "item-555" },
    ],
    pictures: [],
    pro: false,
    page: "/moyata-staya",
    website: "",
    idempotencyKey: "key-myroom-00000001",
  },
  project: {
    ...contact,
    source: "project",
    area: "",
    message: "",
    products: [
      { name: "име от браузъра", variantId: "item-900001", code: "TEST-FLOOR-001", href: "/podove/x", room: "hol" },
      { name: "име от браузъра", variantId: "item-900003", href: "/vrati/x", room: "hol" },
      { name: "име от браузъра", variantId: "item-900002", href: "/steni/x", room: "kuhnya" },
    ],
    pictures: [],
    pro: false,
    page: "/moyata-staya",
    website: "",
    idempotencyKey: "key-project-0000001",
  },
  general: {
    ...contact,
    phone: "",
    source: "general",
    area: "",
    message: "Искам да дойда в шоурума в събота.",
    products: [],
    pictures: [],
    pro: false,
    page: "/zapitvane",
    website: "",
    idempotencyKey: "key-general-0000001",
  },
};

describe("captureInquiry: всеки вход прави точно един валиден запис с верния източник", () => {
  it.each(Object.keys(bodies) as (keyof typeof bodies)[])("%s", async (source) => {
    const { deps, store, count } = setup();
    const r = await captureInquiry(bodies[source], ctx, deps);
    expect(r.kind).toBe("created");
    if (r.kind !== "created") return;
    expect(await count()).toBe(1);
    expect(await store.getById(r.inquiry.id)).toEqual(r.inquiry);
    expect(r.inquiry).toMatchObject({
      id: "00000000-0000-4000-8000-000000000001",
      createdAt: "2026-12-08T09:30:00.000Z",
      source,
      locale: "bg",
      status: "new",
      statusHistory: [{ status: "new", at: "2026-12-08T09:30:00.000Z", actor: "site" }],
      agentRefs: {},
      consent: { given: true, policyVersion: "test-policy-1", timestamp: "2026-12-08T09:30:00.000Z" },
      idempotencyKey: bodies[source].idempotencyKey,
      rev: 1,
    });
  });

  it("продукт: кодът, името и старият id идват от каталога, не от браузъра; квадратурата е на продукта", async () => {
    const { deps } = setup();
    const r = await captureInquiry(bodies.product, ctx, deps);
    expect(r.kind === "created" && r.inquiry).toMatchObject({
      customer: { name: "Тест Тестов", phone: "+359885000001", email: "test@primer.test", preferredContact: "any" },
      items: [{ productCode: "TEST-FLOOR-001", legacyElem: "900001", name: "Тестов ламинат Дъб", verified: true, quantity: 24.5, unit: "m2" }],
      areaM2: 24.5,
      message: "Имате ли го на склад?",
      sourcePage: "/podove/laminat/test",
    });
    expect(r.kind === "created" && r.inquiry.visualizer).toBeUndefined();
  });

  it("стая от визуализатора: носи препратката към стаята и кодовете по повърхност", async () => {
    const { deps } = setup();
    const r = await captureInquiry(bodies.visualizer_room, ctx, deps);
    expect(r.kind === "created" && r.inquiry.visualizer).toEqual({
      savedRoomId: "mabc123def456",
      shareUrl: null,
      roomType: { id: "hol", label: "Хол" },
      productCodesBySurface: { floor: ["TEST-FLOOR-001"], wall: ["000TEST-WALL"], door: ["TEST-DOOR-003"] },
      picturesAttached: 1,
    });
    expect(r.kind === "created" && r.inquiry.items).toEqual([
      { productCode: "TEST-FLOOR-001", legacyElem: "900001", name: "Тестов ламинат Дъб", verified: true, surface: "floor" },
      { productCode: "000TEST-WALL", legacyElem: "900002", name: "Тестов стенен панел", verified: true, surface: "wall" },
      { productCode: "TEST-DOOR-003", name: "Тестова врата", verified: true, surface: "door" },
    ]);
  });

  it("„Моята стая“: запазеният продукт се намира по id на варианта; ненамереният остава без код и е отбелязан", async () => {
    const { deps } = setup();
    const r = await captureInquiry(bodies.my_room, ctx, deps);
    expect(r.kind === "created" && r.inquiry.items).toEqual([
      { productCode: "000TEST-WALL", legacyElem: "900002", name: "Тестов стенен панел", verified: true },
      { productCode: null, name: "Продукт, който вече го няма", verified: false },
    ]);
    // квадратурата е за цялото запитване: при няколко продукта не се приписва на никой от тях
    expect(r.kind === "created" && r.inquiry.areaM2).toBe(60);
  });

  it("„Моят проект“: едно запитване с всички продукти, всеки със стаята си, намерени в каталога", async () => {
    const { deps, count } = setup();
    const r = await captureInquiry(bodies.project, ctx, deps);
    expect(r.kind).toBe("created");
    if (r.kind !== "created") return;
    expect(await count()).toBe(1);
    expect(r.inquiry).toMatchObject({ source: "project", sourcePage: "/moyata-staya", number: "Z-2026-000001" });
    expect(r.inquiry.items).toEqual([
      { productCode: "TEST-FLOOR-001", legacyElem: "900001", name: "Тестов ламинат Дъб", verified: true, room: "hol" },
      { productCode: "TEST-DOOR-003", name: "Тестова врата", verified: true, room: "hol" },
      { productCode: "000TEST-WALL", legacyElem: "900002", name: "Тестов стенен панел", verified: true, room: "kuhnya" },
    ]);
    // без цени, количества и блок за визуализатора
    expect(r.inquiry.visualizer).toBeUndefined();
    expect(JSON.stringify(r.inquiry)).not.toMatch(/price|quantity|име от браузъра/);
    // същият ключ втори път: същото запитване и същият номер
    const again = await captureInquiry(bodies.project, ctx, deps);
    expect(again.kind === "duplicate" && again.inquiry.number).toBe(r.inquiry.number);
    expect(await count()).toBe(1);
  });

  it("„Моят проект“: непозната стая се пропуска, продукт без стая остава без нея; цена и количество не се четат", async () => {
    const { deps } = setup();
    const r = await captureInquiry(
      {
        ...bodies.project,
        idempotencyKey: "key-project-0000002",
        products: [
          { name: "x", variantId: "item-900001", room: "garazh", price: "24,90", quantity: 12 },
          { name: "x", variantId: "item-900002" },
          { name: "x", variantId: "item-900003", room: { id: "hol" } },
        ],
      },
      ctx,
      deps,
    );
    expect(r.kind === "created" && r.inquiry.items.map((i) => [i.productCode, i.room])).toEqual([["TEST-FLOOR-001", undefined], ["000TEST-WALL", undefined], ["TEST-DOOR-003", undefined]]);
    expect(r.kind === "created" && JSON.stringify(r.inquiry)).not.toMatch(/24,90|garazh|quantity/);
  });

  it("стаята се чете само за „Моят проект“: другите входове не я пазят", async () => {
    const { deps } = setup();
    const r = await captureInquiry({ ...bodies.product, products: [{ ...bodies.product.products[0], room: "hol" }] }, ctx, deps);
    expect(r.kind === "created" && r.inquiry.items[0].room).toBeUndefined();
  });

  it("общата форма: само имейл → предпочитан контакт имейл; без продукти", async () => {
    const { deps } = setup();
    const r = await captureInquiry(bodies.general, ctx, deps);
    expect(r.kind === "created" && r.inquiry).toMatchObject({ customer: { phone: "", preferredContact: "email" }, items: [] });
  });

  it("в записа няма цени и картинки, каквото и да прати браузърът", async () => {
    const { deps, store } = setup();
    await captureInquiry({ ...bodies.visualizer_room, price: "99", total: 1234, products: bodies.visualizer_room.products.map((p) => ({ ...p, oldPrice: "50 €", amount: 23.5 })) }, ctx, deps);
    const raw = JSON.stringify((await store.list()).items);
    expect(raw).not.toMatch(/price|amount|total|23[.,]5|€|data:image/i);
  });
});

describe("captureInquiry: откази без запис", () => {
  it("невалидни полета: грешки по полета, нищо не се пази", async () => {
    const { deps, count } = setup();
    const r = await captureInquiry({ ...bodies.general, email: "грешен", consent: false }, ctx, deps);
    expect(r).toEqual({ kind: "invalid", fields: { email: "invalid", consent: "required" } });
    expect(await count()).toBe(0);
  });

  it("липсва съгласие: отказ", async () => {
    const { deps, count } = setup();
    const { consent: _omit, ...body } = bodies.product;
    void _omit;
    expect(await captureInquiry(body, ctx, deps)).toEqual({ kind: "invalid", fields: { consent: "required" } });
    expect(await count()).toBe(0);
  });

  it("попълнено скрито поле: „робот“, нищо не се пази", async () => {
    const { deps, count } = setup();
    expect(await captureInquiry({ ...bodies.product, website: "http://spam.example" }, ctx, deps)).toEqual({ kind: "bot" });
    expect(await count()).toBe(0);
  });

  it("над лимита от един адрес: отказ без запис; друг адрес минава", async () => {
    const { deps, count } = setup(2);
    const send = (n: number, ip = ctx.ip) => captureInquiry({ ...bodies.general, idempotencyKey: `key-rate-${String(n).padStart(10, "0")}` }, { ip }, deps);
    expect((await send(1)).kind).toBe("created");
    expect((await send(2)).kind).toBe("created");
    expect(await send(3)).toMatchObject({ kind: "rate_limited", retryAfterSec: 600 });
    expect(await count()).toBe(2);
    expect((await send(4, "203.0.113.99")).kind).toBe("created");
  });
});

describe("captureInquiry: повторно изпращане", () => {
  it("същият ключ връща първия запис и не прави втори", async () => {
    const { deps, count } = setup();
    const first = await captureInquiry(bodies.product, ctx, deps);
    const again = await captureInquiry({ ...bodies.product, message: "втори опит" }, ctx, deps);
    expect(first.kind).toBe("created");
    expect(again.kind).toBe("duplicate");
    expect(again.kind === "duplicate" && first.kind === "created" && again.inquiry).toEqual(first.kind === "created" && first.inquiry);
    expect(await count()).toBe(1);
  });

  it("две едновременни заявки с един ключ: един запис", async () => {
    const { deps, count } = setup();
    const results = await Promise.all([captureInquiry(bodies.product, ctx, deps), captureInquiry(bodies.product, ctx, deps)]);
    expect(results.map((r) => r.kind).sort()).toEqual(["created", "duplicate"]);
    expect(await count()).toBe(1);
  });

  it("без ключ от браузъра: еднакво съдържание дава един запис, различно съдържание дава нов", async () => {
    const { deps, count } = setup();
    const { idempotencyKey: _omit, ...noKey } = bodies.general;
    void _omit;
    const a = await captureInquiry(noKey, ctx, deps);
    const b = await captureInquiry(noKey, ctx, deps);
    const c = await captureInquiry({ ...noKey, message: "друг въпрос" }, ctx, deps);
    expect([a.kind, b.kind, c.kind]).toEqual(["created", "duplicate", "created"]);
    expect(a.kind === "created" && a.inquiry.idempotencyKey).toMatch(/^auto-[0-9a-f]{40}$/);
    expect(await count()).toBe(2);
  });
});

describe("„Обадете ми се“: кратката заявка за обаждане", () => {
  const callback = {
    source: "callback",
    name: "Тест Обаждане",
    phone: "0885 000 007",
    preferredTime: "afternoon",
    products: [{ name: "име от браузъра", code: "TEST-FLOOR-001", href: "/podove/laminat/test" }],
    consent: true,
    page: "/podove/laminat/test",
    website: "",
    idempotencyKey: "key-callback-0000001",
  };

  it("прави едно запитване с източник callback, свой номер, удобното време и продукта от каталога", async () => {
    const { deps, count } = setup();
    const r = await captureInquiry(callback, ctx, deps);
    if (r.kind !== "created") throw new Error(r.kind);
    expect(r.inquiry).toMatchObject({
      source: "callback",
      number: "Z-2026-000001",
      preferredTime: "afternoon",
      customer: { name: "Тест Обаждане", phone: "+359885000007", email: "", preferredContact: "phone" },
      items: [{ productCode: "TEST-FLOOR-001", name: "Тестов ламинат Дъб", verified: true }],
      status: "new",
      message: "",
    });
    expect(await count()).toBe(1);
    // второ натискане със същия ключ: същото запитване и същият номер
    const again = await captureInquiry(callback, ctx, deps);
    expect(again).toMatchObject({ kind: "duplicate", inquiry: { number: "Z-2026-000001" } });
    expect(await count()).toBe(1);
  });

  it("от „Контакти“: без продукт и без удобно време", async () => {
    const { deps } = setup();
    const r = await captureInquiry({ source: "callback", name: "Тест Контакти", phone: "0885000008", consent: true, page: "/kontakti" }, ctx, deps);
    if (r.kind !== "created") throw new Error(r.kind);
    expect(r.inquiry.source).toBe("callback");
    expect(r.inquiry.items).toEqual([]);
    expect(r.inquiry.preferredTime).toBeUndefined();
    expect(r.inquiry.sourcePage).toBe("/kontakti");
  });

  it("име и телефон са задължителни; съгласието също", async () => {
    const { deps, count } = setup();
    expect(await captureInquiry({ source: "callback", consent: true }, ctx, deps)).toEqual({ kind: "invalid", fields: { name: "required", phone: "required" } });
    // имейлът не замества телефона
    expect(await captureInquiry({ source: "callback", name: "Тест", email: "test@primer.test", consent: true }, ctx, deps)).toEqual({ kind: "invalid", fields: { phone: "required" } });
    expect(await captureInquiry({ ...callback, consent: false }, ctx, deps)).toEqual({ kind: "invalid", fields: { consent: "required" } });
    expect(await captureInquiry({ ...callback, phone: "обадете ми се" }, ctx, deps)).toEqual({ kind: "invalid", fields: { phone: "invalid" } });
    expect(await captureInquiry({ ...callback, preferredTime: "в полунощ" }, ctx, deps)).toEqual({ kind: "invalid", fields: { preferredTime: "invalid" } });
    expect(await count()).toBe(0);
  });

  it("чете само своите полета: имейл, съобщение, квадратура, картинки и втори продукт се пропускат; цени няма", async () => {
    const { deps } = setup();
    const r = await captureInquiry(
      {
        ...callback,
        email: "НЕ-Е-ИМЕЙЛ",
        message: "текст, който формата няма",
        area: "абв",
        pictures: ["не е картинка"],
        price: 24.9,
        products: [...callback.products, { name: "втори", code: "TEST-DOOR-003", price: "19,90" }],
      },
      ctx,
      deps,
    );
    if (r.kind !== "created") throw new Error(r.kind);
    expect(r.inquiry.customer.email).toBe("");
    expect(r.inquiry.message).toBe("");
    expect(r.inquiry.areaM2).toBeUndefined();
    expect(r.inquiry.items).toHaveLength(1);
    expect(JSON.stringify(r.inquiry)).not.toMatch(/price|24\.9|19,90/);
  });

  it("удобното време важи само за „Обадете ми се“", async () => {
    const { deps } = setup();
    const r = await captureInquiry({ ...bodies.product, preferredTime: "morning" }, ctx, deps);
    if (r.kind !== "created") throw new Error(r.kind);
    expect(r.inquiry.preferredTime).toBeUndefined();
  });
});

describe("„Проверете мостра преди посещение“: sample_check", () => {
  const sample = {
    source: "sample_check",
    ...contact,
    visitDate: "2026-12-12",
    products: [
      { name: "име от браузъра", code: "TEST-FLOOR-001", href: "/podove/laminat/test" },
      { name: "запазен в проекта", variantId: "item-900003", room: "hol" },
    ],
    page: "/moyata-staya",
    website: "",
  };

  it("прави едно запитване със свой номер, кодовете от каталога и деня на посещението", async () => {
    const { deps, count } = setup();
    const r = await captureInquiry(sample, ctx, deps);
    if (r.kind !== "created") throw new Error(r.kind);
    expect(r.inquiry).toMatchObject({
      source: "sample_check",
      number: "Z-2026-000001",
      visitDate: "2026-12-12",
      sourcePage: "/moyata-staya",
      items: [
        { productCode: "TEST-FLOOR-001", name: "Тестов ламинат Дъб", verified: true },
        { productCode: "TEST-DOOR-003", name: "Тестова врата", verified: true },
      ],
    });
    // стаята се пази само за „Моят проект“; тук не
    expect(r.inquiry.items.every((i) => i.room === undefined)).toBe(true);
    expect(await count()).toBe(1);
    // агентът получава деня като ново поле по желание (договор v1.6)
    expect(toAgentInquiry(r.inquiry)).toMatchObject({ source: "sample_check", visitDate: "2026-12-12", items: [{ productCode: "TEST-FLOOR-001" }, { productCode: "TEST-DOOR-003" }] });
  });

  it("без ден: полето липсва и в записа, и при агента", async () => {
    const { deps } = setup();
    const { visitDate: _drop, ...noDay } = sample;
    const r = await captureInquiry(noDay, ctx, deps);
    if (r.kind !== "created") throw new Error(r.kind);
    expect("visitDate" in r.inquiry).toBe(false);
    expect("visitDate" in toAgentInquiry(r.inquiry)).toBe(false);
  });

  it("същите продукти за друг ден са ново питане; за същия ден е същото", async () => {
    const { deps, count } = setup();
    await captureInquiry(sample, ctx, deps);
    expect((await captureInquiry(sample, ctx, deps)).kind).toBe("duplicate");
    expect((await captureInquiry({ ...sample, visitDate: "2026-12-13" }, ctx, deps)).kind).toBe("created");
    expect(await count()).toBe(2);
  });

  it("минал ден или без продукт: отказ без запис", async () => {
    const { deps, count } = setup();
    expect(await captureInquiry({ ...sample, visitDate: "2026-12-01" }, ctx, deps)).toMatchObject({ kind: "invalid", fields: { visitDate: "invalid" } });
    expect(await captureInquiry({ ...sample, products: [] }, ctx, deps)).toMatchObject({ kind: "invalid", fields: { products: "required" } });
    expect(await count()).toBe(0);
  });

  it("копието до клиента казва, че ще проверим, а не че мострата е там", async () => {
    const { deps } = setup();
    const r = await captureInquiry(sample, ctx, deps);
    if (r.kind !== "created") throw new Error(r.kind);
    const copy = customerCopy(r.inquiry, { name: "Шоурум", address: "адрес", phone: "телефон", email: null });
    expect(copy.text).toContain("Ще проверим и ще Ви потвърдим.");
    expect(copy.text).toContain("Кога мислите да дойдете: 12.12.2026");
    expect(copy.text).not.toMatch(/изложен[аи]? е|има я в шоурума|е в шоурума/);
  });
});
