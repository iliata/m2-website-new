import { describe, expect, it } from "vitest";
import { applyEnrichment } from "./enrich";
import type { Series, Variant } from "./types";

const variant = (id: string): Variant => ({
  id,
  slug: id,
  code: id,
  name: id,
  colorName: null,
  format: {},
  formatLabel: null,
  images: [],
  price: null,
  oldPrice: null,
  secondaryPrice: null,
  isPromo: false,
  availability: "unknown",
  visualizer: { textureUrl: null, textureSizeMm: null, layingPattern: null, gloss: null, cutoutUrl: null },
});

const series = (over: Partial<Series> = {}): Series => ({
  id: "series-a",
  slug: "a",
  name: "A",
  brand: null,
  collection: null,
  sectionId: "floors",
  categoryId: "cat-38",
  description: "",
  characteristics: { moisture: { value: "none", source: "category", confident: true } },
  attributes: {},
  variants: [variant("item-1")],
  priceFrom: null,
  groupingConfident: true,
  ...over,
});

describe("applyEnrichment", () => {
  it("добавя липсваща стойност от текста с цитата като пояснение", () => {
    const s = series();
    applyEnrichment([s], { a: { facts: { underfloorHeating: { value: true, confident: true, quote: "подходящ за подово отопление" } } } }, {});
    expect(s.characteristics.underfloorHeating).toEqual({ value: true, source: "text", confident: true, note: "подходящ за подово отопление" });
  });

  it("несигурната стойност от AI остава несигурна (за преглед)", () => {
    const s = series();
    applyEnrichment([s], { a: { facts: { underfloorHeating: { value: true, confident: false, quote: "топъл под" } } } }, {});
    expect(s.characteristics.underfloorHeating?.confident).toBe(false);
  });

  it("без цитат не се приема нищо (не се измисля)", () => {
    const s = series();
    applyEnrichment([s], { a: { facts: { underfloorHeating: { value: true, confident: true, quote: "" } } } }, {});
    expect(s.characteristics.underfloorHeating).toBeUndefined();
  });

  it("таблицата печели; при несъгласие стойността става несигурна и отива за преглед", () => {
    const s = series();
    applyEnrichment([s], { a: { facts: { moisture: { value: "kitchen", confident: true, quote: "устойчив на вода" } } } }, {});
    expect(s.characteristics.moisture).toMatchObject({ value: "none", confident: false });
    expect(s.characteristics.moisture?.note).toContain("устойчив на вода");
  });

  it("съгласие с таблицата не променя нищо", () => {
    const s = series();
    applyEnrichment([s], { a: { facts: { moisture: { value: "none", confident: true, quote: "x" } } } }, {});
    expect(s.characteristics.moisture).toEqual({ value: "none", source: "category", confident: true });
  });

  it("слага тона по снимката на варианта", () => {
    const s = series();
    applyEnrichment([s], {}, { "item-1": { tone: "light", confident: true } });
    expect(s.variants[0].tone).toEqual({ value: "light", source: "photo", confident: true });
  });

  it("не пипа разделите без пълни характеристики (решение 5)", () => {
    const s = series({ sectionId: "bath", characteristics: {} });
    applyEnrichment([s], { a: { facts: { underfloorHeating: { value: true, confident: true, quote: "x" } } } }, { "item-1": { tone: "dark", confident: true } });
    expect(s.characteristics).toEqual({});
    expect(s.variants[0].tone).toBeUndefined();
  });
});
