import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { specCoverage } from "../../scripts/catalog-spec-coverage";
import { CategoryTree } from "./routes";
import { specGroupOf, specRows, specSchemas, specUnknown, type SpecGroup } from "./spec-card";
import type { Category, Product, Series, Variant } from "./types";

const categories: Category[] = JSON.parse(readFileSync("data/categories.json", "utf8"));
const catalog: Series[] = JSON.parse(readFileSync("data/catalog.json", "utf8")).series;
const products: Product[] = JSON.parse(readFileSync("data/products.json", "utf8"));
const tree = new CategoryTree(categories);
const baseline = catalog[0];
const sample = (group: SpecGroup, series: Partial<Series> = {}, variant: Partial<Variant> = {}) =>
  Object.fromEntries(specRows(group, { ...baseline, attributes: {}, characteristics: {}, ...series },
    { ...baseline.variants[0], format: {}, ...variant }).map(({ key, value }) => [key, value ?? specUnknown]));

describe("product specification card", () => {
  it("applies a schema to every variant without the generic fallback in the current catalog", () => {
    const groups = new Set(catalog.map((series) => specGroupOf(series, tree)));
    expect([...groups].sort()).toEqual(Object.keys(specSchemas).filter((group) => group !== "other").sort());
    for (const series of catalog) for (const variant of series.variants) {
      const group = specGroupOf(series, tree);
      const rows = specRows(group, series, variant);
      expect(rows.slice(0, specSchemas[group].key.length).every(({ importance }) => importance === "key")).toBe(true);
      expect(rows.slice(specSchemas[group].key.length).every(({ importance }) => importance === "secondary")).toBe(true);
      expect(new Set(rows.map(({ key }) => key)).size).toBe(rows.length);
      expect(rows.some(({ key }) => /code|price|stock|availability/i.test(key))).toBe(false);
    }
  });

  it("keeps total thickness separate from wear layer and uses the selected variant’s size", () => {
    const result = sample("vinyl", { characteristics: { thicknessMm: { confident: true, source: "table", value: [6, 8] } } },
      { name: "Synthetic board matt", format: { widthMm: 181, lengthRangeMm: [450, 1800], thicknessMm: [5.5] } });
    expect(result).toMatchObject({ size: "181 × 450–1800 мм", thickness: "5,5 мм", wearLayer: specUnknown, finish: "Матова" });
    expect(sample("vinyl", { attributes: { "Дебелина на износоустойчивия слой": "0.55mm" } })).toMatchObject({ wearLayer: "0,55 мм", thickness: specUnknown });
    expect(sample("vinyl", {}, { name: "Synthetic satin matt", format: { lengthMm: 1800 } })).toMatchObject({ size: specUnknown, finish: specUnknown });
  });

  it("distinguishes confirmed negative facts from unknown ones and ignores blank placeholders", () => {
    expect(sample("laminate", { characteristics: {
      underfloorHeating: { confident: true, source: "table", value: false },
      moisture: { confident: false, source: "derived", value: "bathroom" },
    }, brand: "  " })).toMatchObject({ heating: "Не", moisture: specUnknown, brand: specUnknown });
    expect(sample("fittings", { attributes: { "Монтаж": "—", "Покритие": "N/A" } })).toMatchObject({ installation: specUnknown, finish: specUnknown });
  });

  it("converts documented tile dimensions and leaves unitless bathroom values unknown", () => {
    expect(sample("tiles", { attributes: { "Размер на плочите": "21.4/61" } })).toMatchObject({ size: "21,4 × 61 см", slip: specUnknown });
    expect(sample("tiles", { attributes: { "Размер на плочите": "300mm/600mm", "Клас против хлъзгане": "R10" } })).toMatchObject({ size: "30 × 60 см", slip: "R10" });
    expect(sample("tiles", {}, { format: { widthMm: 600, lengthMm: 1200 } }).size).toBe("60 × 120 см");
    expect(sample("fixtures", { attributes: { "Размер": "180x80" } }).size).toBe(specUnknown);
    expect(sample("fixtures", { attributes: { "Размер": "180x80 cm", "Монтаж": "стенен" } })).toMatchObject({ size: "180 × 80 см", installation: "стенен", included: specUnknown });
  });

  it("uses door leaf data without filling frame, handing or opening from the leaf dimensions", () => {
    expect(sample("doors", { attributes: { "Предлага се на височина": "2043mm, 1983mm", "Вид на крилото": "Панелно" } }))
      .toMatchObject({ leafHeight: "2043 мм, 1983 мм", leafType: "Панелно", frame: specUnknown, opening: specUnknown, handing: specUnknown, hardware: specUnknown });
    expect(Object.entries(specSchemas).filter(([, schema]) => schema.doorGuide).map(([group]) => group)).toEqual(["doors", "frames"]);
  });

  it("reports all categories and rates derived from the exact card rows", () => {
    const report = specCoverage(categories, catalog, products);
    expect(report.categoryMap).toHaveLength(categories.length);
    expect(report.groups.reduce((n, group) => n + group.variants, 0)).toBe(report.scope.variants);
    const vinyl = report.groups.find(({ group }) => group === "vinyl")!;
    expect(vinyl.fields.find(({ key }) => key === "wearLayer")).toMatchObject({ filled: 0, missing: vinyl.variants, fillRate: 0 });
    expect(report.inventory.sourceAttributes.length).toBeGreaterThan(report.inventory.renderedAttributes.length);
  });
});
