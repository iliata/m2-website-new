import { describe, expect, it } from "vitest";
import demo from "@/data/door-configurator/demo.json";
import { amountText } from "@/lib/catalog/price";
import { cardPrice } from "@/lib/catalog/query";
import type { Series } from "@/lib/catalog/types";
import { applyDoorPrices, doorCatalogOf, doorDrawingSvg, doorFromCents, doorModelOfVariant, isGeneratedDoorSeries, isGeneratedHandleVariant } from "./catalog-products";
import { validateDataset } from "./dataset";
import { availability, choose, initialState, setWall } from "./engine";
import { priceSummary } from "./pricing";

const checked = validateDataset(demo);
if (!checked.ok) throw new Error(checked.errors.join("; "));
const ds = checked.dataset;
const catalog = doorCatalogOf(ds);
const doors = catalog.entries.filter((e) => e.place.root === "interiorni-vrati").map((e) => e.series);
const handles = catalog.entries.filter((e) => e.place.root !== "interiorni-vrati").map((e) => e.series);

describe("каталогът от набора на конфигуратора", () => {
  it("прави една серия на колекция и един вариант на модел", () => {
    expect(doors).toHaveLength(ds.collections.length);
    expect(doors.flatMap((s) => s.variants)).toHaveLength(ds.params.model.length);
    for (const s of doors) {
      expect(isGeneratedDoorSeries(s)).toBe(true);
      for (const v of s.variants) expect(ds.params.model.some((m) => m.id === doorModelOfVariant(v.id))).toBe(true);
    }
  });

  it("дава на всеки вариант свой код и адрес, без цени и без кодове на производителя", () => {
    const variants = catalog.entries.flatMap((e) => e.series.variants);
    expect(new Set(variants.map((v) => v.code)).size).toBe(variants.length);
    for (const e of catalog.entries) expect(new Set(e.series.variants.map((v) => v.slug)).size).toBe(e.series.variants.length);
    expect(variants.every((v) => v.code.startsWith("BAR-"))).toBe(true);
    // в записания каталог няма нито една цена: слагат се при зареждане от набора
    expect(variants.every((v) => v.price === null && v.oldPrice === null)).toBe(true);
    expect(catalog.entries.every((e) => e.series.priceFrom === null)).toBe(true);
    expect(JSON.stringify(catalog)).not.toMatch(/mfrLabel|"code":"(?!BAR-)/);
  });

  it("слага чертеж вместо снимка и го казва", () => {
    for (const s of doors) {
      expect(s.imageNote).toBeTruthy();
      for (const v of s.variants) expect(v.images[0]).toMatch(/^\/img\/door-drawings\/[a-z0-9]+\.svg$/);
    }
    expect(Object.keys(catalog.drawings).length).toBeGreaterThan(0);
    const svg = doorDrawingSvg(undefined, undefined);
    expect(svg.startsWith("<svg")).toBe(true);
    expect(doorDrawingSvg(undefined, undefined)).toBe(svg);
  });

  it("прави дръжките по цвят и заключване само от редовете в набора", () => {
    expect(handles.length).toBeGreaterThan(0);
    for (const s of handles) {
      expect(s.variants.every((v) => isGeneratedHandleVariant(v.id) && doorModelOfVariant(v.id) === null)).toBe(true);
      expect(s.variants.every((v) => v.images.length === 0)).toBe(true);
    }
  });
});

describe("цената „от“", () => {
  const model = ds.params.model[0].id;

  it("е сборът на основния вариант: еднокрила, отваряема, 80 см, без дръжка, най-евтината каса", () => {
    const cents = doorFromCents(ds, model);
    expect(cents).not.toBeNull();
    let state = initialState(ds, { values: { model } });
    for (const [param, value] of [["leafCount", "single"], ["construction", "swing"], ["width", "80"], ["rebate", "rebated"], ["lockFunction", "none"], ["handleModel", "none"]] as const) {
      if (ds.params[param]?.some((o) => o.id === value)) state = choose(ds, state, param, value);
    }
    if (!state.values.colour) {
      const colour = availability(ds, state, "colour").find((o) => o.status !== "disabled");
      if (colour) state = choose(ds, state, "colour", colour.option.id);
    }
    const sums = [];
    for (let mm = 60; mm <= 350; mm += 10) {
      const summary = priceSummary(ds, setWall(ds, state, mm));
      if (summary.mode === "priced" && summary.perDoorCents !== null) sums.push(summary.perDoorCents);
    }
    expect(cents).toBe(Math.min(...sums));
  });

  it("липсва за модел, който го няма в набора", () => {
    expect(doorFromCents(ds, "няма-такъв")).toBeNull();
  });

  it("се слага върху генерираните серии и не пипа другите", () => {
    const other = { ...doors[0], id: "series-друга", variants: doors[0].variants.map((v) => ({ ...v, id: `item-${v.slug}` })) } as Series;
    const [priced, untouched] = applyDoorPrices([doors[0], other], ds);
    expect(untouched).toBe(other);
    const first = priced.variants.find((v) => doorModelOfVariant(v.id) === model)!;
    expect(first.price).toEqual({ amount: doorFromCents(ds, model)! / 100, currency: "EUR", from: true });
    expect(priced.priceFrom?.from).toBe(true);
    expect(amountText(first.price!)).toMatch(/^от \d/);
    // „от“ веднъж, не „от от“
    expect(cardPrice(priced)).toMatch(/^от \d[^о]*$/);
  });

  it("дава на дръжката точната цена на реда ѝ, без „от“", () => {
    const [priced] = applyDoorPrices([handles[0]], ds);
    const withPrice = priced.variants.filter((v) => v.price);
    expect(withPrice.length).toBeGreaterThan(0);
    expect(withPrice.every((v) => v.price!.from === undefined)).toBe(true);
  });

  it("без набор или без цени оставя „цена при запитване“", () => {
    expect(applyDoorPrices(doors, null)).toBe(doors);
    expect(applyDoorPrices(doors, { ...ds, prices: [] })).toBe(doors);
  });
});
