import { describe, expect, it } from "vitest";
import { buildSeries, collectionKey, confirmGrouping, formatLabel } from "./group";
import type { Product } from "./types";

const p = (over: Partial<Product> & { id: string; name: string }): Product => ({
  slug: over.id,
  code: over.id,
  categoryId: "cat-38",
  sectionId: "floors",
  images: [`https://m2-bg.com/img/${over.id}.webp`],
  description: "",
  price: null,
  availability: "unknown",
  attributes: {},
  ...over,
});

describe("collectionKey", () => {
  it("не различава фаската и главните букви", () => {
    expect(collectionKey("Vitality Jumbo Aqua 4V")).toBe(collectionKey("VITALITY JUMBO AQUA"));
    expect(collectionKey("Chateau Hidro + 4V")).toBe("chateau hidro");
  });
});

describe("formatLabel", () => {
  it("ширина × дължина и дебелина на човешки език", () => {
    expect(formatLabel({ widthMm: 270, lengthMm: 2200, thicknessMm: [11] })).toBe("270 × 2200 мм · 11 мм");
    expect(formatLabel({ widthMm: 120, lengthRangeMm: [450, 1800], thicknessMm: [15] })).toBe("120 × 450–1800 мм · 15 мм");
    expect(formatLabel({ thicknessMm: [4, 6, 8] })).toBe("4 / 6 / 8 мм");
    expect(formatLabel({})).toBeNull();
  });
});

describe("buildSeries", () => {
  const lam = (id: string, name: string, extra: Partial<Product> = {}) =>
    p({
      id,
      name,
      brand: "Balterio® Laminate Flooring",
      attributes: { Колекция: "Vitality Jumbo Aqua 4V", Дължина: "1261 mm", Ширина: "244 mm", Дебелина: "8 mm", Клас: "AC4/32" },
      ...extra,
    });

  it("групира по марка + колекция + материал; цветовете стават варианти", () => {
    const { series } = buildSeries(
      [
        lam("item-1", "BALTERIO VITALITY JUMBO AQUA 4V 8mm OAK LOFT JUM00430APL", { price: { amount: 30, currency: "EUR", unit: "м²" } }),
        lam("item-2", "BALTERIO VITALITY JUMBO AQUA 4V 8mm OAK URBAN JUM00426APL", { price: { amount: 28.5, currency: "EUR", unit: "м²" } }),
      ],
      [],
    );
    expect(series).toHaveLength(1);
    const s = series[0];
    expect(s.name).toBe("Balterio Vitality Jumbo Aqua");
    expect(s.brand).toBe("Balterio");
    expect(s.variants.map((v) => v.colorName)).toEqual(["Oak Loft", "Oak Urban"]);
    expect(s.priceFrom).toEqual({ amount: 28.5, currency: "EUR", unit: "м²" });
    expect(s.characteristics.material?.value).toBe("laminate");
    expect(s.characteristics.moisture?.value).toBe("kitchen");
    expect(s.characteristics.durability?.value).toBe("family");
    expect(s.characteristics.plankKind?.value).toBe("wide");
    expect(s.groupingConfident).toBe(true);
    expect(s.variants[0].visualizer).toEqual({ textureUrl: null, textureSizeMm: null, layingPattern: null, gloss: null, cutoutUrl: null });
  });

  it("смесена серия (дъски и рибена кост): видът е на вариантите, не на серията", () => {
    const { series } = buildSeries(
      [
        lam("item-1", "BALTERIO VITALITY JUMBO AQUA OAK LOFT"),
        lam("item-2", "BALTERIO VITALITY JUMBO AQUA OAK LOFT HB", { attributes: { Колекция: "Vitality Jumbo Aqua 4V", "Тип на редене": "Рибена кост", Ширина: "120 mm", Дължина: "600 mm" } }),
      ],
      [],
    );
    expect(series[0].characteristics.plankKind).toBeUndefined();
    expect(series[0].plankKinds).toEqual(["wide", "herringbone"]);
    expect(series[0].variants[1].plankKind?.value).toBe("herringbone");
  });

  it("стаи само за домашни подове; офис/търговски клас, PVC и линолеум → без измислени стаи", () => {
    const { series } = buildSeries(
      [
        lam("item-1", "BALTERIO VITALITY JUMBO AQUA OAK LOFT"),
        p({ id: "item-2", name: "МОКЕТ DESSO AIRMASTER", brand: "Desso", categoryId: "cat-51", attributes: { Колекция: "AirMaster", Клас: "33" } }),
        p({ id: "item-3", name: "PVC НАСТИЛКА TARKETT IQ GRANIT", brand: "Tarkett", categoryId: "cat-267", attributes: { Колекция: "iQ Granit" } }),
        p({ id: "item-4", name: "ДЕКИНГ WPC X", brand: "Y", categoryId: "cat-65", attributes: { Колекция: "Garden" } }),
      ],
      [],
    );
    const rooms = Object.fromEntries(series.map((s) => [s.variants[0].id, s.characteristics.rooms?.value]));
    expect(rooms["item-1"]).toEqual(["spalnya", "hol", "kabinet", "koridor", "kuhnya"]);
    expect(rooms["item-2"]).toBeUndefined();
    expect(rooms["item-3"]).toBeUndefined();
    expect(rooms["item-4"]).toEqual(["terasa"]);
  });

  it("ламинат с клас 33 / AC5 пак е за дома (по-здравият ламинат не губи стаите)", () => {
    const { series } = buildSeries([lam("item-1", "SKEMA PRESTIGE GOLD HYDRO PEPPER OAK", { attributes: { Колекция: "Prestige Gold Hydro", Клас: "AC5/33" } })], []);
    expect(series[0].characteristics.durability?.value).toBe("commercial");
    expect(series[0].characteristics.rooms?.value).toEqual(["spalnya", "hol", "kabinet", "koridor", "kuhnya"]);
  });

  it("различни марки или материали не се смесват", () => {
    const { series } = buildSeries(
      [
        lam("item-1", "BALTERIO VITALITY JUMBO AQUA OAK LOFT"),
        lam("item-2", "LVT X OAK", { categoryId: "cat-49" }),
        lam("item-3", "OTHER OAK", { brand: "Kronospan" }),
      ],
      [],
    );
    expect(series).toHaveLength(3);
  });

  it("врати, баня и професионалисти: всеки продукт е отделна серия с таблицата си (решение 5)", () => {
    const { series } = buildSeries(
      [
        p({ id: "item-9", name: "ИНТЕРИОРНА ВРАТА (С ФАЛЦ) ARTE", sectionId: "doors", categoryId: "cat-100", attributes: { "Вид на крилото": "Плътно" } }),
        p({ id: "item-10", name: "ИНТЕРИОРНА ВРАТА (С ФАЛЦ) DECO", sectionId: "doors", categoryId: "cat-100" }),
      ],
      [],
    );
    expect(series).toHaveLength(2);
    expect(series[0].attributes).toEqual({ "Вид на крилото": "Плътно" });
    expect(series[0].characteristics.durability).toBeUndefined();
  });

  it("без колекция в подовете → отделна серия, но за преглед", () => {
    const { series } = buildSeries([p({ id: "item-5", name: "ЛАМИНАТ НЕЩО", brand: "Egger" })], []);
    expect(series[0].groupingConfident).toBe(false);
  });

  it("аксесоари без колекция (первази, подложки, профили) → отделна серия, без преглед", () => {
    const { series } = buildSeries([p({ id: "item-6", name: "ПЕРВАЗ HDPS ARSTYL Z10", categoryId: "cat-334" })], []);
    expect(series[0].characteristics.material?.value).toBe("skirting");
    expect(series[0].groupingConfident).toBe(true);
  });

  it("без колекция, но с подсказка от AI (само думи от името) → групира по нея", () => {
    const panel = (id: string, size: string) =>
      p({ id, name: `FN NEUHOFER АКУСТИЧЕН ПАНЕЛ DPRINT ${size}/19mm`, brand: "FNNeuhofer Holz", sectionId: "walls", categoryId: "cat-62" });
    const hints = {
      "item-1": { collection: "Dprint", confident: true, note: "размери на един панел" },
      "item-2": { collection: "Dprint", confident: true, note: "размери на един панел" },
      "item-3": { collection: "Нещо друго", confident: true, note: "думи извън името" },
    };
    const { series } = buildSeries([panel("item-1", "573/573"), panel("item-2", "1133/2400"), panel("item-3", "1693/2400")], [], hints);
    const dprint = series.find((s) => s.variants.length === 2)!;
    expect(dprint.groupingConfident).toBe(true);
    expect(dprint.variants.map((v) => v.id)).toEqual(["item-1", "item-2"]);
    // подсказка с думи, които ги няма в името, не се приема
    expect(series.find((s) => s.variants[0].id === "item-3")!.groupingConfident).toBe(false);
  });

  it("подсказка от AI с confident: false → групира, но за преглед с бележка", () => {
    const { series } = buildSeries(
      [p({ id: "item-4", name: "SKEMA YLES FOLIA 537/190/15 OAK HARENA", brand: "Skema", categoryId: "cat-47" })],
      [],
      { "item-4": { collection: "Yles Folia", confident: false, note: "моделът е Folia от линията Yles" } },
    );
    expect(series[0].groupingConfident).toBe(false);
    expect(series[0].groupingNote).toContain("AI");
  });

  it("два варианта с еднакъв цвят и размер → съмнително групиране", () => {
    const { series } = buildSeries([lam("item-1", "BALTERIO VITALITY JUMBO AQUA OAK LOFT 1"), lam("item-2", "BALTERIO VITALITY JUMBO AQUA OAK LOFT 2")], []);
    expect(series[0].groupingConfident).toBe(false);
  });

  it("изключва услугите („Консултация“) и ги отчита", () => {
    const { series, excluded } = buildSeries([p({ id: "item-7", name: "КОНСУЛТАЦИЯ" })], []);
    expect(series).toHaveLength(0);
    expect(excluded).toEqual([{ id: "item-7", name: "КОНСУЛТАЦИЯ", reason: "услуга, не продукт" }]);
  });

  it("продукт само в „Разпродажба“ получава раздел по материала", () => {
    const { series } = buildSeries(
      [p({ id: "item-8", name: "МОКЕТ ITC APOLLO 198", sectionId: null, categoryId: "cat-284", listedIn: ["cat-284", "cat-36"], isPromo: true })],
      [],
    );
    expect(series[0].sectionId).toBe("floors");
    expect(series[0].variants[0].isPromo).toBe(true);
  });

  it("варианти, които изглеждат еднакви, получават различаващия ги код от името", () => {
    const panel = (id: string, name: string) => p({ id, name, brand: "Murso", sectionId: "walls", categoryId: "cat-62", attributes: { Колекция: "Stone Line" } });
    const { series } = buildSeries(
      [
        panel("item-1", "MURSO GYPSUM WALL PANEL STONE LINE S3 600/1200/35 WHITE PRIMER"),
        panel("item-2", "MURSO GYPSUM WALL PANEL STONE LINE S2 600/1200/35 WHITE PRIMER"),
      ],
      [],
    );
    expect(series[0].variants.map((v) => v.colorName)).toEqual(["Gypsum White Primer · S3", "Gypsum White Primer · S2"]);
    expect(series[0].groupingConfident).toBe(false); // групирането пак е за поглед
  });

  it("слъговете на сериите са уникални", () => {
    const { series } = buildSeries(
      [
        p({ id: "item-1", name: "A", brand: "X", attributes: { Колекция: "Same" } }),
        p({ id: "item-2", name: "B", brand: "X", attributes: { Колекция: "Same" }, categoryId: "cat-49" }),
      ],
      [],
    );
    expect(new Set(series.map((s) => s.slug)).size).toBe(2);
  });
});

describe("confirmGrouping (AI в Claude Code е погледнал съмнителното групиране)", () => {
  it("потвърдената серия става сигурна; бележката остава за справка; непознат slug се връща", () => {
    const { series } = buildSeries([p({ id: "item-1", name: "A", brand: "X", attributes: { Колекция: "Segno" } }), p({ id: "item-2", name: "A", brand: "X", attributes: { Колекция: "Segno" } })], []);
    expect(series[0].groupingConfident).toBe(false);
    const unknown = confirmGrouping(series, { [series[0].slug]: "ляви и десни дъски на рибена кост", "no-such": "x" });
    expect(series[0].groupingConfident).toBe(true);
    expect(series[0].groupingNote).toBe("потвърдено от AI: ляви и десни дъски на рибена кост");
    expect(unknown).toEqual(["no-such"]);
  });
});
