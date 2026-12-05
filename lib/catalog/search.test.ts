import { describe, expect, it } from "vitest";
import { groupBySection, normalize, searchSeries } from "./search";
import type { Series, Variant } from "./types";

const v = (id: string, over: Partial<Variant> = {}): Variant => ({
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
  ...over,
});
const s = (id: string, over: Partial<Series> = {}): Series => ({
  id,
  slug: id,
  name: id,
  brand: null,
  collection: null,
  sectionId: "floors",
  categoryId: "c",
  description: "",
  characteristics: {},
  attributes: {},
  variants: [v(`${id}-1`)],
  priceFrom: null,
  groupingConfident: true,
  ...over,
});

const all: Series[] = [
  s("lumbertech", { name: "Skema Lumbertech Varnish", brand: "Skema", categoryId: "lam", variants: [v("a", { code: "LT-204", colorName: "Rovere Conero" })] }),
  s("wood", { name: "Kährs Wood Design", brand: "Kährs", categoryId: "lvt" }),
  s("fano", { name: "Врата Fano", brand: null, collection: "Vera", sectionId: "doors", categoryId: "vr" }),
  s("tile", { name: "Blustyle Elite Calacatta", brand: "Blustyle", sectionId: "bath", categoryId: "pl" }),
  s("lt204", { name: "Друг продукт LT-2040", categoryId: "lam" }),
];
const names: Record<string, string[]> = { lam: ["Ламинат"], lvt: ["LVT (SPC) настилки"], vr: ["Интериорни врати"], pl: ["Плочки"], c: [] };
const categoryNames = (x: Series) => names[x.categoryId] ?? [];
const ids = (q: string) => searchSeries(all, q, categoryNames).map((h) => h.series.id);

describe("normalize", () => {
  it("малки букви, без ударения и излишни интервали", () => {
    expect(normalize("  Kährs   WOOD ")).toBe("kahrs wood");
  });
});

describe("searchSeries", () => {
  it("търси по име, марка, колекция, код, цвят и категория", () => {
    expect(ids("lumbertech")).toEqual(["lumbertech"]);
    expect(ids("blustyle")).toEqual(["tile"]);
    expect(ids("vera")).toEqual(["fano"]);
    expect(ids("conero")).toEqual(["lumbertech"]);
    expect(ids("ламинат")).toEqual(expect.arrayContaining(["lumbertech", "lt204"]));
  });

  it("всички думи трябва да съвпаднат", () => {
    expect(ids("skema ламинат")).toEqual(["lumbertech"]);
    expect(ids("skema врата")).toEqual([]);
  });

  it("без значение от главни букви и ударения", () => {
    expect(ids("KAHRS")).toEqual(["wood"]);
  });

  it("намира и при друго окончание (врати → Врата, ламинати → Ламинат)", () => {
    expect(ids("врати")).toContain("fano");
    expect(ids("ламинати")).toContain("lumbertech");
  });

  it("разпознава заявка на разговорен език за под в кухнята", () => {
    const floor = s("floor", { roomsByType: ["kuhnya"] });
    expect(searchSeries([floor, all[2]], "под за кухня", categoryNames).map(({ series }) => series.id)).toEqual(["floor"]);
  });

  it("точният код е най-отгоре", () => {
    expect(ids("lt-204")[0]).toBe("lumbertech");
  });

  it("празно или едносимволно търсене не връща нищо", () => {
    expect(ids("")).toEqual([]);
    expect(ids(" a ")).toEqual([]);
  });
});

describe("groupBySection", () => {
  it("групира по раздел в реда на менюто и пази реда вътре", () => {
    const hits = [all[3], all[2], all[0], all[1]].map((series, i) => ({ series, score: 10 - i }));
    const groups = groupBySection(hits);
    expect(groups.map((g) => g.sectionId)).toEqual(["floors", "doors", "bath"]);
    expect(groups[0].hits.map((h) => h.series.id)).toEqual(["lumbertech", "wood"]);
  });
});
