import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { captureInquiry, type CaptureDeps, type ProductResolver } from "./capture";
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
