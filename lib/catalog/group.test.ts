import { describe, expect, it } from "vitest";
import { buildSeries, collectionKey, confirmGrouping, formatLabel, prettyName, assignHomeCategory } from "./group";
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

  it("плочките са в сантиметри (преглед В2), дебелината остава в мм", () => {
    expect(formatLabel({ widthMm: 600, lengthMm: 1200, thicknessMm: [9.5] }, "cm")).toBe("60 × 120 см · 9,5 мм");
    expect(formatLabel({ widthMm: 200, lengthMm: 800 }, "cm")).toBe("20 × 80 см");
  });
});

describe("buildSeries: плочки (преглед В2)", () => {
  const tile = (id: string, name: string, extra: Partial<Product> = {}) =>
    p({ id, name, sectionId: "bath", categoryId: "cat-106", brand: "Blustyle", ...extra });

  it("„60/120“ в името на плочка е 60 × 120 см, не мм", () => {
    const { series } = buildSeries([tile("item-1", "BLUSTYLE ELITE STATUARIO GLOSSY 60/120", { attributes: { Дебелина: "9.5 mm" } })], []);
    const v = series[0].variants[0];
    expect(v.format).toMatchObject({ widthMm: 600, lengthMm: 1200 });
    expect(v.formatLabel).toBe("60 × 120 см · 9,5 мм");
  });

  it("„20/80“ → 20 × 80 см; и когато плочката е изброена в категорията само чрез listedIn", () => {
    const { series } = buildSeries([tile("item-2", "LOVE CERAMIC NATIVE BEIGE 20/80", { categoryId: "cat-280", listedIn: ["cat-280", "cat-106"] })], []);
    expect(series[0].variants[0].format).toMatchObject({ widthMm: 200, lengthMm: 800 });
  });

  it("плочка в „Разпродажба“ се познава по „Тип: Плочки“", () => {
    const { series } = buildSeries([tile("item-4", "BLUSTYLE ELITE CALACATTA GLOSSY 60/120", { categoryId: "cat-284", listedIn: ["cat-284"], attributes: { Тип: "Плочки" } })], []);
    expect(series[0].variants[0].formatLabel).toBe("60 × 120 см");
  });

  it("подовете не се пипат: „190/1900“ остава в мм", () => {
    const { series } = buildSeries([p({ id: "item-3", name: "KAHRS ARTISAN 190/1900 OAK STRAW 4V", brand: "Kährs" })], []);
    expect(series[0].variants[0].format).toMatchObject({ widthMm: 190, lengthMm: 1900 });
    expect(series[0].variants[0].formatLabel).toBe("190 × 1900 мм");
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

describe("врати — вариант Б (решение 14, Фаза 3): един модел в друго покритие = една серия", () => {
  const cats = [
    { id: "c-deco-cell", slug: "deco-cell", name: "DECO CELL (с и без фалц)", parentId: "c-doors", sectionId: "doors" as const },
    { id: "c-deco-cpl", slug: "deco-cpl", name: "DECO CPL (с и без фалц)", parentId: "c-doors", sectionId: "doors" as const },
    { id: "c-modern-cell", slug: "modern-cell", name: "Modern CELL (с и без фалц)", parentId: "c-doors", sectionId: "doors" as const },
    { id: "c-modern-cpl", slug: "modern-cpl", name: "Modern CPL (с и без фалц)", parentId: "c-doors", sectionId: "doors" as const },
    { id: "c-vera", slug: "venus-vera", name: "Venus VERA", parentId: "c-doors", sectionId: "doors" as const },
    { id: "c-diva", slug: "diva-fit", name: "DIVA FIT", parentId: "c-handles", sectionId: "doors" as const },
  ];
  const door = (id: string, name: string, categoryId: string, collection?: string, brand?: string) =>
    p({ id, name, categoryId, sectionId: "doors", brand, attributes: collection ? { Колекция: collection } : {} });

  it("Deco и CPL Deco на D.R.E са в различни категории на стария сайт: две серии, втората носи името на категорията си (решение № 88)", () => {
    const { series } = buildSeries(
      [door("item-1", "ИНТЕРИОРНА ВРАТА (С ФАЛЦ) DECO", "c-deco-cell", "Deco", "D.R.E"), door("item-2", "ИНТЕРИОРНА ВРАТА (С ФАЛЦ) CPL DECO", "c-deco-cpl", "Deco", "D.R.E")],
      cats,
    );
    expect(series.map((s) => [s.name, s.categoryId])).toEqual([["Врата Deco", "c-deco-cell"], ["Врата Deco · DECO CPL", "c-deco-cpl"]]);
    expect(series[1].slug).toBe(`${series[0].slug}-deco-cpl`);
    expect(series.map((s) => s.variants.map((v) => v.id))).toEqual([["item-1"], ["item-2"]]);
  });

  it("клетка, повторена два пъти от стария сайт, се показва веднъж", () => {
    const d = door("item-1", "ИНТЕРИОРНА ВРАТА DECO", "c-deco-cpl", "Deco", "D.R.E");
    d.attributes["Цвят DRE CPL"] = "gray dark, white, acaciagray dark, white, acacia";
    const { series } = buildSeries([d], cats);
    expect(series[0].attributes["Цвят DRE CPL"]).toBe("gray dark, white, acacia");
  });

  it("Modern и Modern CPL остават отделни: в данните са различни колекции", () => {
    const { series } = buildSeries(
      [door("item-1", "ИНТЕРИОРНА ВРАТА (С ФАЛЦ) MODERN", "c-modern-cell", "Modern", "D.R.E"), door("item-2", "ИНТЕРИОРНА ВРАТА (С ФАЛЦ) CPL MODERN", "c-modern-cpl", "Modern CPL", "D.R.E")],
      cats,
    );
    expect(series).toHaveLength(2);
  });

  it("моделите на колекция Vera са отделни серии, колекцията остава за филтъра", () => {
    const { series } = buildSeries(
      [door("item-1", "ИНТЕРИОРНА ВРАТА VENUS DESIGN VERA AVENTURA", "c-vera", "Vera", "Venus Design"), door("item-2", "ИНТЕРИОРНА ВРАТА VENUS DESIGN VERA AVENUE", "c-vera", "Vera", "Venus Design")],
      cats,
    );
    expect(series.map((s) => s.name)).toEqual(["Врата Vera Aventura", "Врата Vera Avenue"]);
    expect(series.map((s) => s.collection)).toEqual(["Vera", "Vera"]);
    expect(series.every((s) => s.variants[0].colorName === null)).toBe(true);
  });

  it("дръжка в две покрития е една серия", () => {
    const { series } = buildSeries([door("item-1", "ДРЪЖКА DIVA FIT BRASS", "c-diva"), door("item-2", "ДРЪЖКА DIVA FIT KW BLACK MATT", "c-diva")], cats);
    expect(series).toHaveLength(1);
    expect(series[0].name).toBe("Дръжка Diva Fit");
    expect(series[0].variants.map((v) => v.colorName)).toEqual(["Brass", "Black Matt"]);
  });

  it("каси и системи остават поотделно, с четимо име", () => {
    const { series } = buildSeries([door("item-1", "КАСА ЗА ИНТЕРИОРНА ВРАТА BARANSKI OPTIMO РЕГУЛИРУЕМА БЕЗ ФАЛЦ", "c-frames")], cats);
    expect(series[0].name).toBe("Каса за интериорна врата Baranski Optimo регулируема без фалц");
  });
});

describe("prettyName (имената без колекция: врати, баня)", () => {
  it("латинските думи с главна буква, съкращенията и кодовете — както са", () => {
    expect(prettyName("СМЕСИТЕЛ ЗА МИВКА GROHE EUROSMART")).toBe("Смесител за мивка Grohe Eurosmart");
    expect(prettyName("ИНТЕРИОРНА ВРАТА VENUS DESIGN EXTRA INCISA 4 E90")).toBe("Интериорна врата Venus Design Extra Incisa 4 E90");
    expect(prettyName("ВРАТА CPL D.R.E ALU")).toBe("Врата CPL D.R.E ALU");
    expect(prettyName("CALACATTA 60/60 ГРАНИТОГРЕС II")).toBe("Calacatta 60/60 гранитогрес II");
  });
});

describe("assignHomeCategory (сериите само в „Разпродажба“/„Промоции“ получават категория по материала)", () => {
  const cats = [
    { id: "c-lam", slug: "laminat", name: "Ламинат", parentId: null, sectionId: "floors" as const },
    { id: "c-sale", slug: "razprodazhba", name: "Разпродажба", parentId: null, sectionId: null },
    { id: "c-tiles", slug: "plochki-granitogres-i-fayans", name: "Плочки", parentId: null, sectionId: "bath" as const },
    { id: "c-san", slug: "sanitaren-fayans", name: "Санитарен фаянс", parentId: null, sectionId: "bath" as const },
  ];
  it("ламинат от разпродажбата → Ламинат; плочка → Плочки; друго за баня → Санитарен фаянс", () => {
    const { series } = buildSeries(
      [
        p({ id: "item-1", name: "ЛАМИНАТ KRONO X", categoryId: "c-sale", sectionId: null, attributes: { Тип: "Ламинат" } }),
        p({ id: "item-2", name: "BLUSTYLE ELITE 60/120 ГРАНИТОГРЕС", categoryId: "c-sale", sectionId: "bath" }),
        p({ id: "item-3", name: "СМЕСИТЕЛ GROHE", categoryId: "c-sale", sectionId: "bath" }),
      ],
      cats,
    );
    assignHomeCategory(series, cats);
    expect(series.map((s) => s.categoryId)).toEqual(["c-lam", "c-tiles", "c-san"]);
  });
});

describe("преглед Д3", () => {
  const cats = [{ id: "c-h", slug: "polaris", name: "Polaris", parentId: "c-handles", sectionId: "doors" as const }];
  const handle = (id: string, name: string, description: string, brand?: string) => p({ id, name, categoryId: "c-h", sectionId: "doors", description, brand });

  it("марката на дръжката идва от данните: първият ред на описанието, само ако е марка, която вече имаме", () => {
    const { series } = buildSeries(
      [
        handle("item-1", "ДРЪЖКА ARCTUS", "<p>x</p>", "D.R.E"),
        handle("item-2", "ДРЪЖКА POLARIS", "<p><strong>DRE Polaris – дръжка за интериорни врати</strong></p><p>Polaris е дръжка.</p>"),
        handle("item-3", "ДРЪЖКА ZETA", "<p><strong>Zeta – дръжка за интериорни врати</strong></p>"),
      ],
      cats,
    );
    const brand = (n: string) => series.find((s) => s.name === n)?.brand;
    expect(brand("Дръжка Arctus")).toBe("DRE");
    expect(brand("Дръжка Polaris")).toBe("DRE");
    expect(brand("Дръжка Zeta")).toBeNull();
  });

  it("описанието под заглавието е на избрания вариант, когато се различава", () => {
    const floor = (id: string, color: string, description: string) =>
      p({ id, name: `KAHRS WOOD DESIGN ${color}`, brand: "Kährs", description, attributes: { Колекция: "Wood Design" } });
    const { series } = buildSeries(
      [
        floor("item-1", "KILSBERGEN", "<p>Kährs Wood Design Kilsbergen е винилов под в цвят Kilsbergen, с дълги дъски.</p>"),
        floor("item-2", "SAXON", "<p>Kährs Wood Design Saxon е винилов под в цвят Saxon.</p>"),
      ],
      [],
    );
    expect(series).toHaveLength(1);
    const [kil, sax] = series[0].variants;
    expect(kil.lead).toBeUndefined();
    expect(sax.lead).toBe("Kährs Wood Design Saxon е винилов под в цвят Saxon.");
  });
});
