import { describe, expect, it } from "vitest";
import { promoPicks } from "./showcase";
import type { Series, Variant } from "./types";

const v = (id: string, over: Partial<Variant> = {}): Variant => ({
  id,
  slug: id,
  code: id,
  name: id,
  colorName: null,
  format: {},
  formatLabel: null,
  images: [`https://m2-bg.com/img/${id}.webp`],
  price: { amount: 20, currency: "EUR", unit: "м²" },
  oldPrice: null,
  secondaryPrice: null,
  isPromo: false,
  availability: "unknown",
  visualizer: { textureUrl: null, textureSizeMm: null, layingPattern: null, gloss: null, cutoutUrl: null },
  ...over,
});
const promo = (id: string) => v(id, { isPromo: true, oldPrice: { amount: 30, currency: "EUR", unit: "м²" } });
const s = (id: string, brand: string, variants: Variant[]): Series => ({
  id,
  slug: id,
  name: id,
  brand,
  collection: null,
  sectionId: "floors",
  categoryId: "c",
  description: "",
  characteristics: {},
  attributes: {},
  variants,
  priceFrom: { amount: 20, currency: "EUR", unit: "м²" },
  groupingConfident: true,
});

describe("promoPicks (преглед В5: на началната само истински промоции)", () => {
  it("само серии с промо вариант (с цена, стара цена и снимка); картата е на промо варианта", () => {
    const all = [
      s("plain", "A", [v("p1")]),
      s("promo", "B", [v("x1"), promo("x2")]),
      s("no-photo", "C", [{ ...promo("n1"), images: [] }]),
      s("no-old", "D", [v("o1", { isPromo: true })]),
    ];
    const r = promoPicks(all, 4);
    expect(r.map((x) => [x.series.id, x.variant.id])).toEqual([["promo", "x2"]]);
  });

  it("първо по една от марка, после допълва", () => {
    const all = [s("a1", "A", [promo("a1v")]), s("a2", "A", [promo("a2v")]), s("b1", "B", [promo("b1v")])];
    expect(promoPicks(all, 2).map((x) => x.series.id)).toEqual(["a1", "b1"]);
    expect(promoPicks(all, 3).map((x) => x.series.id)).toEqual(["a1", "b1", "a2"]);
  });

  it("няма промоции → празно (блокът не показва измислени „нови“)", () => {
    expect(promoPicks([s("plain", "A", [v("p1")])], 4)).toEqual([]);
  });
});
