import { describe, expect, it } from "vitest";
import {
  catalogImagePaths, catalogQualityExitCode, checkCatalogQuality,
  type CatalogQualityRule, type CatalogQualitySnapshot, type ToolProductReference,
} from "./quality";

const image = "/img/board.webp";
const price = { amount: 0, currency: "EUR" as const };
const category = { id: "cat-38", slug: "laminat", name: "Ламинат", parentId: null, sectionId: "floors" as const };
const variant = {
  id: "item-1", slug: "oak", code: "0007", name: "Дъб", images: [image],
  imageAlts: { [image]: "Мостра от дъб" }, price, availability: "out_of_stock" as const,
};
const series = {
  id: "series-boards", slug: "boards", name: "Подови дъски", categoryId: category.id, sectionId: category.sectionId,
  variants: [variant],
};
const product = {
  id: "item-2", slug: "trim", name: "Перваз", code: "0008", images: [image],
  categoryId: category.id, sectionId: category.sectionId,
};
const baseline: CatalogQualitySnapshot = {
  categories: [category], series: [series],
  localImages: new Map([[image, true]]),
};
const withVariant = (changes: Partial<CatalogQualitySnapshot["series"][number]["variants"][number]>): CatalogQualitySnapshot =>
  ({ ...baseline, series: [{ ...series, variants: [{ ...variant, ...changes }] }] });
const rows = (rule: CatalogQualityRule, snapshot: CatalogQualitySnapshot) =>
  checkCatalogQuality(snapshot).filter(({ ruleId }) => ruleId === rule);

describe("catalog quality rules", () => {
  it("CQ001 checks product and variant codes, preserving leading zeros", () => {
    expect(rows("CQ001", { ...baseline, products: [{ ...product, code: "0007 " }] }))
      .toEqual(expect.arrayContaining([expect.objectContaining({ entityId: variant.id }), expect.objectContaining({ entityId: product.id })]));
    expect(rows("CQ001", { ...baseline, products: [{ ...product, code: "7" }, { ...product, id: variant.id, code: variant.code }] })).toEqual([]);
  });

  it("CQ002 checks global series/category slugs, scoped variant slugs and canonical paths", () => {
    const shared = { ...series, id: "series-alias", variants: [{ ...variant, id: "item-2", code: "8" }] };
    const snapshot = { ...baseline, series: [series, shared] };
    expect(rows("CQ002", snapshot).map(({ field }) => field)).toEqual(["slug", "slug", "canonicalUrl", "canonicalUrl"]);
    expect(rows("CQ002", { ...baseline, series: [series, { ...shared, slug: "different" }] })).toEqual([]);
    expect(rows("CQ002", {
      ...baseline, series: [{ ...series, variants: [...series.variants, ...shared.variants] }],
    })).toHaveLength(2);
    expect(rows("CQ002", {
      ...baseline, products: [{ ...product, canonicalUrl: "/podove/laminat/%62oards/?mode=display" }],
    }).map(({ field }) => field)).toEqual(["canonicalUrl", "canonicalUrl"]);
  });

  it("CQ003 requires article name, code and category, but does not require a fabricated series code", () => {
    expect(rows("CQ003", { ...baseline, products: [{ ...product, name: " ", code: "", categoryId: "" }] })
      .map(({ field }) => field).sort()).toEqual(["categoryId", "code", "name"]);
    expect(rows("CQ003", withVariant({ name: "", code: "" }))).toHaveLength(2);
    expect(rows("CQ003", { ...baseline, products: [product] })).toEqual([]);
  });

  it("CQ004 reports an orphan variant and accepts either modeled parent", () => {
    const detached = { ...variant, id: "item-3", code: "0009" };
    expect(rows("CQ004", withVariant({ parentId: "unknown-series" }))).toHaveLength(1);
    expect(rows("CQ004", { ...baseline, detachedVariants: [detached] })).toHaveLength(1);
    expect(rows("CQ004", { ...baseline, products: [product], detachedVariants: [
      { ...detached, parentId: product.id }, { ...detached, id: "item-4", parentId: series.id },
    ] })).toEqual([]);
  });

  it.each(["visualizer", "finder", "dollhouse"] as const)("CQ005 validates %s references", (tool) => {
    const link: ToolProductReference = { tool, source: "fixture", target: "variant", value: "unknown-variant" };
    expect(rows("CQ005", { ...baseline, references: [link] })).toEqual([
      expect.objectContaining({ severity: "error", entityType: tool, entityId: link.value, field: link.source }),
    ]);
    expect(rows("CQ005", { ...baseline, references: [
      { ...link, value: variant.id }, { ...link, target: "code", value: variant.code },
      { ...link, target: "series", value: series.id }, { ...link, target: "product", value: variant.id },
    ] })).toEqual([]);
  });

  it("CQ006 detects even a null private price, without copying values to findings", () => {
    const leaked = { ...variant, supplier_price: null, details: { costPrice: "DO-NOT-REPORT" }, internal: { price: null } };
    const result = rows("CQ006", { ...baseline, series: [{ ...series, variants: [leaked] }] });
    expect(result.map(({ field }) => field)).toEqual(["supplier_price", "details.costPrice", "internal.price"]);
    expect(JSON.stringify(result)).not.toContain("DO-NOT-REPORT");
    expect(rows("CQ006", withVariant({ price, secondaryPrice: price, oldPrice: price }))).toEqual([]);
  });

  it("CQ007 detects blank and dangling main images, and allows the site's role fallback", () => {
    expect(rows("CQ007", withVariant({ images: [" "] }))).toHaveLength(1);
    expect(rows("CQ007", withVariant({ primaryImage: "/missing.jpg" }))).toHaveLength(1);
    expect(rows("CQ007", withVariant({ images: ["", image], primaryImage: image }))).toEqual([]);
  });

  it("CQ008 uses supplied I/O evidence, leaving unknown and remote paths unchecked", () => {
    expect(rows("CQ008", { ...baseline, localImages: new Map([[image, false]]) })).toHaveLength(1);
    expect(rows("CQ008", { ...baseline, localImages: new Map() })).toEqual([]);
    expect(rows("CQ008", baseline)).toEqual([]);
  });

  it("CQ009 aggregates generated alt fallbacks and warns when an explicit blank overrides them", () => {
    expect(rows("CQ009", withVariant({ imageAlts: {} }))).toEqual([expect.objectContaining({ severity: "info", count: 1 })]);
    expect(rows("CQ009", withVariant({ imageAlts: { [image]: " " } }))).toEqual([
      expect.objectContaining({ severity: "warning", entityId: variant.id }),
      expect.objectContaining({ severity: "info", count: 1 }),
    ]);
    expect(rows("CQ009", baseline)).toEqual([expect.objectContaining({ severity: "info", count: 0 })]);
    const emptyWithFallback = { ...variant, id: "item-3", slug: "blank", code: "003", images: [], imageAlts: { [image]: "" } };
    expect(rows("CQ009", { ...baseline, series: [{ ...series, variants: [variant, emptyWithFallback] }] })[0])
      .toEqual(expect.objectContaining({ severity: "warning", entityId: emptyWithFallback.id }));
  });

  it("CQ010 distinguishes empty series and categories from populated ancestors", () => {
    expect(rows("CQ010", { ...baseline, series: [{ ...series, variants: [] }] }).map(({ entityType }) => entityType))
      .toEqual(["series", "category"]);
    const sub = { ...category, id: "sub", slug: "wood", parentId: category.id };
    expect(rows("CQ010", { ...baseline, categories: [category, sub], series: [{ ...series, categoryId: sub.id }] })).toEqual([]);
  });

  it("CQ011 rejects missing, circular and cross-section category chains", () => {
    expect(rows("CQ011", { ...baseline, series: [{ ...series, categoryId: "absent" }] })).toHaveLength(1);
    expect(rows("CQ011", { ...baseline, categories: [{ ...category, parentId: category.id }] })).toHaveLength(1);
    expect(rows("CQ011", { ...baseline, categories: [{ ...category, sectionId: "walls" }] })).toHaveLength(1);
    expect(rows("CQ011", baseline)).toEqual([]);
  });

  it("CQ012 flags placeholder prose and leaves unrelated substrings alone", () => {
    expect(rows("CQ012", withVariant({ name: "Lorem ipsum", lead: "TODO" })).map(({ field }) => field)).toEqual(["name", "lead"]);
    expect(rows("CQ012", withVariant({ name: "Contest Oak", lead: "Преминава тестове за издръжливост." }))).toEqual([]);
  });

  it("CQ013 detects corrupted Cyrillic without flagging clean Cyrillic", () => {
    expect(rows("CQ013", withVariant({ name: "Ð”ÑŠÐ±", lead: "РџСЂРѕРґСѓРєС‚", colorName: "Сив �" }))).toHaveLength(3);
    expect(rows("CQ013", withVariant({ name: "Русе · сив дъб" }))).toEqual([]);
  });

  it("CQ014 checks only explicitly supplied legacy IDs", () => {
    expect(rows("CQ014", {
      ...withVariant({ legacyItemId: 7 }), products: [{ ...product, elemId: "7" }],
    })).toHaveLength(2);
    expect(rows("CQ014", { ...baseline, products: [product] })).toEqual([]);
  });

  it("CQ015 totals expected unknown values at info severity, preserving zero price and stock states", () => {
    const withUnknowns = { ...withVariant({ price: null, availability: "unknown" }), leadTimes: new Map<string, number>() };
    expect(rows("CQ015", withUnknowns).map(({ field, severity, count }) => [field, severity, count]))
      .toEqual([["price", "info", 1], ["stock", "info", 1], ["leadTime", "info", 1]]);
    expect(rows("CQ015", { ...baseline, leadTimes: new Map([[variant.id, 0]]) }).map(({ count }) => count)).toEqual([0, 0, 0]);
    expect(rows("CQ015", baseline).at(-1)?.message).toContain("not modeled");
    expect(catalogQualityExitCode(checkCatalogQuality(withUnknowns), true)).toBe(0);
  });

  it("CQ016 counts remote URLs once and never marks them broken", () => {
    const remote = "https://images.invalid/oak.webp";
    const input = {
      ...withVariant({ images: [remote, remote], imageAlts: { [remote]: "Дъб" } }),
      localImages: new Map([[remote, false]]),
    };
    expect(catalogImagePaths(input)).toEqual(new Set([remote]));
    expect(rows("CQ016", input)).toEqual([expect.objectContaining({ count: 1, message: expect.stringContaining("not checked (remote)") })]);
    expect(rows("CQ008", input)).toEqual([]);
    expect(rows("CQ016", baseline)[0].count).toBe(0);
  });

  it("CQ017 groups unique URLs by domain and distinguishes remote-only from unusable galleries", () => {
    const alpha = "https://example.invalid/a.jpg";
    const beta = "//other.invalid/b.jpg";
    const missing = "/absent.jpg";
    const input = {
      ...baseline,
      localImages: new Map([[image, true], [missing, false]]),
      series: [{ ...series, variants: [
        { ...variant, images: [alpha, beta, alpha] },
        { ...variant, id: "item-2", code: "8", images: [alpha, image] },
        { ...variant, id: "item-3", code: "9", images: [beta, missing] },
        { ...variant, id: "item-4", code: "10", images: [] },
      ] }],
    };
    expect(rows("CQ017", input).map(({ field, count, severity }) => [field, count, severity])).toEqual([
      ["example.invalid", 1, "info"], ["other.invalid", 1, "info"], ["allRemoteVariants", 1, "info"], ["variantsWithoutLocalFallback", 3, "info"],
    ]);
    expect(rows("CQ017", baseline).map(({ count }) => count)).toEqual([0, 0]);
  });
});

it("uses the CLI exit policy for clean, warning-only and error cases", () => {
  const clean = checkCatalogQuality(baseline);
  const warnings = checkCatalogQuality(withVariant({ images: [] }));
  const errors = checkCatalogQuality(withVariant({ code: "" }));
  expect([catalogQualityExitCode(clean, true), catalogQualityExitCode(warnings), catalogQualityExitCode(warnings, true),
    catalogQualityExitCode(errors), catalogQualityExitCode(errors, true)]).toEqual([0, 0, 1, 1, 1]);
});
