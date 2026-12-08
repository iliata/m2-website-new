/**
 * Целият път през адреса /api/zapitvane с истинския каталог (през CatalogSource) и хранилището за разработка във
 * временен файл. Клиентите са измислени; кодовете на продуктите се четат от каталога, не се измислят.
 */
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { Variant } from "@/lib/catalog/types";

vi.mock("server-only", () => ({}));
process.env.INQUIRY_LOCAL_STORE = path.join(mkdtempSync(path.join(tmpdir(), "m2-route-")), "inquiries.json");
// без ключовете: формата е „Демо“ и нищо не излиза навън
for (const k of ["SUPABASE_URL", "SUPABASE_SECRET_KEY", "BREVO_API_KEY", "MAIL_FROM"]) delete process.env[k];

const { POST } = await import("./route");
const { getInquiryStore } = await import("@/lib/inquiries/runtime");
const { catalog } = await import("@/lib/catalog");

const store = getInquiryStore()!;
let ipCounter = 0;
/** всяка заявка от „друг адрес“, за да не пречи ограничението; тестът за него ползва един адрес */
const post = (body: unknown, ip = `198.51.100.${++ipCounter}`) =>
  POST(new Request("http://localhost/api/zapitvane", { method: "POST", headers: { "Content-Type": "application/json", "x-forwarded-for": ip }, body: JSON.stringify(body) }));
const count = async () => (await store.list({ limit: 200 })).items.length;

const contact = { name: "Тест Тестов", phone: "0885 000 001", email: "", consent: true, website: "", pictures: [], pro: false, message: "", area: "" };
let floor: Variant;
let wall: Variant;

beforeAll(async () => {
  const pick = async (sectionId: "floors" | "walls") => (await catalog.listSeries({ sectionId }))[0].variants[0];
  floor = await pick("floors");
  wall = await pick("walls");
});

describe("POST /api/zapitvane", () => {
  it("продукт: един запис с източник product, кодът и старият id са от каталога", async () => {
    const before = await count();
    const r = await post({ ...contact, source: "product", products: [{ name: "x", code: floor.code, href: "/podove/x" }], page: "/podove/x", idempotencyKey: "route-product-000001" });
    const j = (await r.json()) as { ok: boolean; demo?: boolean; id: string };
    expect(r.status).toBe(200);
    expect(j).toMatchObject({ ok: true, demo: true });
    expect(await count()).toBe(before + 1);
    const saved = await store.getById(j.id);
    expect(saved).toMatchObject({ source: "product", status: "new", items: [{ productCode: floor.code, name: floor.name, verified: true }] });
    const elem = /\/bg\/item\/(\d+)\//.exec(floor.sourceUrl ?? "")?.[1];
    expect(saved?.items[0].legacyElem).toBe(elem);
  });

  it("стая от визуализатора: препратката към стаята и кодовете по повърхност", async () => {
    const r = await post({
      ...contact,
      source: "visualizer_room",
      products: [
        { name: floor.name, code: floor.code, price: "1 €", surface: "floor" },
        { name: wall.name, code: wall.code, surface: "wall" },
      ],
      visualizer: { savedRoomId: "mroute123456", roomId: "hol", roomLabel: "Хол" },
      page: "/moyata-staya?staya=mroute123456&snimka=1",
      idempotencyKey: "route-room-00000001",
    });
    const j = (await r.json()) as { id: string };
    const saved = await store.getById(j.id);
    expect(saved).toMatchObject({
      source: "visualizer_room",
      visualizer: { savedRoomId: "mroute123456", shareUrl: null, roomType: { id: "hol", label: "Хол" }, productCodesBySurface: { floor: [floor.code], wall: [wall.code] } },
    });
    expect(JSON.stringify(saved)).not.toMatch(/price|€/);
  });

  it("„Моята стая“ и общата форма: верният източник", async () => {
    const a = await post({ ...contact, source: "my_room", products: [{ name: "x", href: "/x", variantId: wall.id }], page: "/moyata-staya", idempotencyKey: "route-myroom-0000001" });
    const b = await post({ ...contact, source: "general", products: [], page: "/zapitvane", idempotencyKey: "route-general-000001" });
    const savedA = await store.getById(((await a.json()) as { id: string }).id);
    const savedB = await store.getById(((await b.json()) as { id: string }).id);
    expect(savedA).toMatchObject({ source: "my_room", items: [{ productCode: wall.code, verified: true }] });
    expect(savedB).toMatchObject({ source: "general", items: [] });
  });

  it("невалидно: 400 с грешки по полета и стария код на грешката; нищо не се пази", async () => {
    const before = await count();
    const r = await post({ ...contact, phone: "", source: "general", consent: false });
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ ok: false, error: "contact", fields: { contact: "required", consent: "required" } });
    const r2 = await post({ ...contact, source: "general", consent: false });
    expect(await r2.json()).toEqual({ ok: false, error: "invalid", fields: { consent: "required" } });
    expect(await count()).toBe(before);
  });

  it("същият ключ втори път: същият запис, отбелязан като повторение", async () => {
    const body = { ...contact, source: "general", products: [], page: "/zapitvane", idempotencyKey: "route-repeat-0000001" };
    const first = (await (await post(body)).json()) as { id: string };
    const before = await count();
    const again = (await (await post(body)).json()) as { id: string; duplicate?: boolean };
    expect(again).toMatchObject({ ok: true, id: first.id, duplicate: true });
    expect(await count()).toBe(before);
  });

  it("скритото поле: отговорът е „прието“, но запис няма", async () => {
    const before = await count();
    const r = await post({ ...contact, source: "general", website: "http://spam.example" });
    expect(await r.json()).toEqual({ ok: true });
    expect(await count()).toBe(before);
  });

  it("твърде много заявки от един адрес: 429 с Retry-After, без запис", async () => {
    const ip = "198.51.100.250";
    for (let i = 0; i < 10; i++) expect((await post({ ...contact, source: "general", idempotencyKey: `route-rate-${String(i).padStart(10, "0")}` }, ip)).status).toBe(200);
    const before = await count();
    const r = await post({ ...contact, source: "general", idempotencyKey: "route-rate-9999999999" }, ip);
    expect(r.status).toBe(429);
    expect(Number(r.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect(await r.json()).toEqual({ ok: false, error: "rate" });
    expect(await count()).toBe(before);
  });

  it("счупено тяло: 400", async () => {
    const r = await POST(new Request("http://localhost/api/zapitvane", { method: "POST", body: "{" }));
    expect(r.status).toBe(400);
  });
});
