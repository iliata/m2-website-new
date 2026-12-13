import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import demoJson from "@/data/door-configurator/demo.json";
import { captureInquiry, type CaptureDeps } from "@/lib/inquiries/capture";
import { toAgentInquiry } from "@/lib/inquiries/agent-view";
import { customerCopy } from "@/lib/inquiries/customer-copy";
import { createLocalInquiryStore } from "@/lib/inquiries/local-store";
import { createMemoryRateLimiter } from "@/lib/inquiries/rate-limit";
import { staffNotification } from "@/lib/mail/staff";
import { validateDataset } from "./dataset";
import { choose, initialState, setQty, setWall } from "./engine";
import { resolveDoorShare } from "./inquiry";
import { encodeState } from "./share";
import type { DoorDataset, DoorState, ParamId } from "./types";

/** ТЕСТОВИ ДАННИ: демо наборът е с измислени цени, а кодовете `TEST-…` по-долу са измислени за теста. */
const checked = validateDataset(demoJson);
if (!checked.ok) throw new Error(checked.errors.join("\n"));
const ds = checked.dataset;
const coded: DoorDataset = {
  ...ds,
  params: { ...ds.params, colour: ds.params.colour.map((c) => (c.id === "15" ? { ...c, code: "TEST-C15", mfrLabel: "TEST jasnoszary" } : c)) },
  prices: ds.prices.map((r) => (r.line === "leaf" && r.kind === "base" && r.when[0].in[0] === "sofia-b1" ? { ...r, code: "TEST-LEAF-B1" } : r)),
};

const pick = (steps: [ParamId, string][], from: DoorState = initialState(ds)) => steps.reduce((s, [param, id]) => choose(ds, s, param, id), from);
const basic: [ParamId, string][] = [
  ["model", "sofia-b1"],
  ["colour", "15"],
  ["width", "80"],
  ["side", "right"],
  ["rebate", "flush"],
  ["lockFunction", "cylinder"],
  ["handleModel", "scala"],
  ["handleColour", "nickel-brushed"],
];
const share = encodeState(setQty(setWall(ds, pick(basic), 130), 2));

function setup(data: DoorDataset = coded, showPrices = true) {
  let n = 0;
  const store = createLocalInquiryStore(path.join(mkdtempSync(path.join(tmpdir(), "m2-door-")), "inquiries.json"));
  const deps: CaptureDeps = {
    store,
    limiter: createMemoryRateLimiter({ limit: 100, windowMs: 600_000 }),
    // вариантът на колекцията в каталога: измислен за теста
    resolveProduct: async ({ variantId }) => (variantId === "item-9874" ? { code: "TEST-SOFIA", name: "Тестова колекция Sofia" } : null),
    resolveDoorConfig: async (text) => resolveDoorShare(data, text, showPrices),
    policyVersion: "test-policy-1",
    now: () => new Date("2026-12-12T09:30:00.000Z"),
    newId: () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`,
  };
  return { store, deps };
}
const ctx = { ip: "203.0.113.9" };
const body = (config: unknown, extra: Record<string, unknown> = {}) => ({
  name: "Тест Тестов",
  phone: "0885 000 001",
  email: "test@primer.test",
  consent: true,
  source: "door_config",
  message: "",
  products: [{ name: "<b>име от браузъра</b>", config }],
  pictures: [],
  pro: false,
  page: "/konfigurator-vrati",
  website: "",
  idempotencyKey: "key-door-000000000001",
  ...extra,
});

describe("конфигурацията срещу данните", () => {
  it("пълна конфигурация → редове, брой и какво е видял клиентът; без нито една цена", () => {
    const r = resolveDoorShare(coded, share, true)!;
    expect(r.name).toBe("Врата по конфигурация: Sofia B.1, 15 светлосиво, 80 см");
    expect(r.variantId).toBe("item-9874");
    expect(r.config.quantity).toBe(2);
    expect(r.config.priceShown).toBe("total");
    expect(r.config.demoData).toBe(true);
    expect(r.config.lines.find((l) => l.label === "Цвят")).toEqual({ label: "Цвят", value: "15 светлосиво", code: "TEST-C15", mfr: "TEST jasnoszary" });
    expect(r.config.codes).toEqual([{ label: "Крило Sofia B.1", code: "TEST-LEAF-B1" }]);
    expect(JSON.stringify(r.config)).not.toMatch(/cents|€|\d,\d\d/);
  });

  it("казва дали клиентът е видял обща цена, част от цените или никакви", () => {
    expect(resolveDoorShare(ds, share, false)!.config.priceShown).toBe("hidden");
    const partial = encodeState(setWall(ds, pick([...basic, ["colour", "16"]]), 130));
    expect(resolveDoorShare(ds, partial, true)!.config.priceShown).toBe("partial");
  });

  it("непълна, с противоречие или с непозната опция → не е запитване", () => {
    expect(resolveDoorShare(ds, encodeState(pick(basic.slice(0, 3))), true)).toBeNull();
    // клиентът сам е избрал видими панти, после врата без фалц: противоречие, което той трябва да реши
    const conflict = pick([["rebate", "rebated"], ["hinges", "std3"], ["rebate", "flush"]], setWall(ds, pick(basic), 130));
    expect(resolveDoorShare(ds, encodeState(conflict), true)).toBeNull();
    expect(resolveDoorShare(ds, share.replace("c=15", "c=99"), true)).toBeNull();
    expect(resolveDoorShare(ds, "", true)).toBeNull();
    expect(resolveDoorShare(ds, { m: "sofia-b1" }, true)).toBeNull();
  });
});

describe("запитване от конфигуратора", () => {
  it("записва се с номер; името и редовете са от сървъра, не от браузъра", async () => {
    const { deps } = setup();
    const result = await captureInquiry(body(share), ctx, deps);
    if (result.kind !== "created") throw new Error(result.kind);
    const inq = result.inquiry;
    expect(inq.number).toMatch(/^Z-2026-\d{6}$/);
    expect(inq.source).toBe("door_config");
    expect(inq.items).toHaveLength(1);
    expect(inq.items[0]).toMatchObject({ productCode: "TEST-SOFIA", verified: true, name: "Врата по конфигурация: Sofia B.1, 15 светлосиво, 80 см" });
    expect(inq.items[0].doorConfig!.quantity).toBe(2);
    expect(JSON.stringify(inq)).not.toContain("име от браузъра");
    expect(JSON.stringify(inq)).not.toMatch(/cents|"price"|"total":/);
  });

  it("без конфигурация или с невалидна → отказ, нищо не се записва", async () => {
    const { deps, store } = setup();
    for (const config of [undefined, "", "m=niama", share.replace("c=15", "c=99"), "<script>", "x".repeat(2000)]) {
      const result = await captureInquiry(body(config, { idempotencyKey: `key-door-${String(config).length}-0000000000` }), ctx, deps);
      expect(result.kind, String(config).slice(0, 20)).toBe("invalid");
    }
    expect((await store.list({ limit: 10 })).items).toHaveLength(0);
  });

  it("колекция без запис в каталога: редът остава с името от сървъра", async () => {
    const { deps } = setup();
    const result = await captureInquiry(body(share), ctx, { ...deps, resolveProduct: async () => null });
    if (result.kind !== "created") throw new Error(result.kind);
    expect(result.inquiry.items[0]).toMatchObject({ productCode: null, verified: false, name: "Врата по конфигурация: Sofia B.1, 15 светлосиво, 80 см" });
  });

  it("писмото до екипа носи избора, кодовете и връзка към конфигурацията; без цени и без срок", async () => {
    const { deps } = setup();
    const result = await captureInquiry(body(share), ctx, deps);
    if (result.kind !== "created") throw new Error(result.kind);
    const mail = staffNotification(result.inquiry, "https://m2.test");
    expect(mail.subject).toContain("Конфигуратор на врати");
    expect(mail.text).toContain("Модел: Sofia B.1");
    expect(mail.text).toContain("Стена: 130 мм, каса с обхват 120–140 мм");
    expect(mail.text).toContain("Цвят: 15 светлосиво [код TEST-C15] [TEST jasnoszary]");
    expect(mail.text).toContain("Символи на производителя: Крило Sofia B.1 TEST-LEAF-B1");
    expect(mail.text).toContain("Брой: 2 еднакви врати");
    expect(mail.text).toContain(`https://m2.test/konfigurator-vrati?${result.inquiry.items[0].doorConfig!.share}`);
    expect(mail.text).toContain("Клиентът е видял ориентировъчна обща цена на сайта.");
    expect(mail.text).toContain("демо данни");
    expect(mail.text + mail.html).not.toMatch(/€|седмиц|срок за|производство/i);
  });

  it("копието до клиента е без кодовете на производителя и без цени", async () => {
    const { deps } = setup();
    const result = await captureInquiry(body(share), ctx, deps);
    if (result.kind !== "created") throw new Error(result.kind);
    const copy = customerCopy(result.inquiry, { name: "Шоурум", address: null, phone: "+359 000", email: null });
    expect(copy.text).toContain("Врата по конфигурация: Sofia B.1, 15 светлосиво, 80 см");
    expect(copy.text).toContain("- Изпълнение: Без фалц");
    expect(copy.text + copy.html).not.toMatch(/TEST-|jasnoszary|€/);
  });

  it("агентът получава конфигурацията като добавка към реда", async () => {
    const { deps } = setup();
    const result = await captureInquiry(body(share), ctx, deps);
    if (result.kind !== "created") throw new Error(result.kind);
    const item = toAgentInquiry(result.inquiry).items[0];
    expect(item.catalogName).toBe("Врата по конфигурация: Sofia B.1, 15 светлосиво, 80 см");
    expect(item.doorConfig).toMatchObject({ dataset: "demo-2026-12", quantity: 2, priceShown: "total", demoData: true, codes: [{ label: "Крило Sofia B.1", code: "TEST-LEAF-B1" }] });
    expect(item.doorConfig!.path).toBe(`/konfigurator-vrati?${result.inquiry.items[0].doorConfig!.share}`);
  });

  it("същата конфигурация втори път със същия ключ не прави второ запитване", async () => {
    const { deps, store } = setup();
    await captureInquiry(body(share), ctx, deps);
    expect((await captureInquiry(body(share), ctx, deps)).kind).toBe("duplicate");
    expect((await store.list({ limit: 10 })).items).toHaveLength(1);
  });

  it("другите форми не приемат конфигурация: полето се пропуска", async () => {
    const { deps } = setup();
    const result = await captureInquiry(body(share, { source: "product", idempotencyKey: "key-door-product-0000001" }), ctx, deps);
    if (result.kind !== "created") throw new Error(result.kind);
    expect(result.inquiry.items[0].doorConfig).toBeUndefined();
  });
});
