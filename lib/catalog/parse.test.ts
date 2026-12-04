import { describe, expect, it } from "vitest";
import {
  brandName,
  colorNameFrom,
  durabilityFrom,
  formatFrom,
  materialFrom,
  moistureFrom,
  parseThicknessMm,
  plankKindFrom,
} from "./parse";

describe("parseThicknessMm", () => {
  it("чете една дебелина с или без интервал", () => {
    expect(parseThicknessMm("8 mm")).toEqual([8]);
    expect(parseThicknessMm("5.5mm")).toEqual([5.5]);
  });
  it("събира дъска + вградена подложка", () => {
    expect(parseThicknessMm("5mm+1mm")).toEqual([6]);
  });
  it("чете списък от дебелини", () => {
    expect(parseThicknessMm("4mm, 6mm, 8mm")).toEqual([4, 6, 8]);
  });
  it("връща празно при липса", () => {
    expect(parseThicknessMm(undefined)).toEqual([]);
    expect(parseThicknessMm("—")).toEqual([]);
  });
});

describe("formatFrom", () => {
  it("взима дължина и ширина от таблицата", () => {
    expect(formatFrom("X", { Дължина: "2200 mm", Ширина: "270 mm", Дебелина: "11 mm" })).toEqual({
      lengthMm: 2200,
      widthMm: 270,
      thicknessMm: [11],
    });
  });
  it("чете размер от името „ширина/дължина-дължина/дебелина“, когато таблицата няма", () => {
    expect(formatFrom("TARKETT PRIVILEGE NOBILE OAK 120/450-1800/15", {})).toEqual({
      widthMm: 120,
      lengthRangeMm: [450, 1800],
      thicknessMm: [15],
    });
    expect(formatFrom("KAHRS ARTISAN 190/1900 OAK STRAW 4V", { Дебелина: "15mm" })).toEqual({
      widthMm: 190,
      lengthMm: 1900,
      thicknessMm: [15],
    });
  });
  it("таблицата печели пред името", () => {
    expect(formatFrom("X 190/1900", { Дължина: "1200 mm", Ширина: "190 mm" })).toMatchObject({ lengthMm: 1200, widthMm: 190 });
  });

  it("плочки: размерът в името е в сантиметри (преглед В2)", () => {
    expect(formatFrom("BLUSTYLE ELITE CALACATTA GLOSSY 60/120", {}, "cm")).toEqual({ widthMm: 600, lengthMm: 1200 });
    expect(formatFrom("LOVE CERAMIC NATIVE 20/80", {}, "cm")).toEqual({ widthMm: 200, lengthMm: 800 });
    expect(formatFrom("RONDINE VOLCANO 120/280", { Дебелина: "6 mm" }, "cm")).toEqual({ widthMm: 1200, lengthMm: 2800, thicknessMm: [6] });
    // без "cm" — както досега, в мм
    expect(formatFrom("X 60/120", {})).toEqual({ widthMm: 60, lengthMm: 120 });
  });
});

describe("durabilityFrom", () => {
  it("клас 32 / AC4 → дом с деца и животни", () => {
    expect(durabilityFrom({ Клас: "AC4/32" })).toMatchObject({ value: "family", confident: true, note: "клас 32 · AC4" });
  });
  it("взима най-високия клас: 23/33 → офис и магазин", () => {
    expect(durabilityFrom({ "Клас на износоустойчивост": "23/33" })?.value).toBe("commercial");
  });
  it("промишлен клас 4x → офис и магазин", () => {
    expect(durabilityFrom({ "Клас на износоустойчивост": "34/42" })?.value).toBe("commercial");
  });
  it("клас 31 → целия дом; 21–23 → спалня", () => {
    expect(durabilityFrom({ "Клас на износоустойчивост": "31" })?.value).toBe("home");
    expect(durabilityFrom({ "Клас на износоустойчивост": "22 - LC2" })?.value).toBe("bedroom");
    expect(durabilityFrom({ Клас: "AC3" })?.value).toBe("home");
  });
  it("без клас → нищо (не се измисля)", () => {
    expect(durabilityFrom({ Дебелина: "8 mm" })).toBeUndefined();
  });
});

describe("materialFrom", () => {
  it("по категорията", () => {
    expect(materialFrom(["cat-38"], "X")?.value).toBe("laminate");
    expect(materialFrom(["cat-44"], "X")?.value).toBe("parquet");
    expect(materialFrom(["cat-49"], "X")?.value).toBe("vinyl");
  });
  it("по името, когато е само в „Разпродажба“", () => {
    expect(materialFrom(["cat-284", "cat-36"], "МОКЕТ ITC APOLLO 198")).toMatchObject({ value: "carpet", source: "name" });
  });
  it("по полето „Тип“, когато категорията не казва", () => {
    expect(materialFrom(["cat-284"], "TARKETT SOMMER 1233 4V OAK MOCHA", "Ламинат")).toMatchObject({ value: "laminate", source: "table" });
    expect(materialFrom(["cat-284"], "CAPRI KONG BIANCO 60/60", "Плочки")?.value).toBe("ceramic");
  });
  it("непознато → нищо", () => {
    expect(materialFrom(["cat-999"], "НЕЩО")).toBeUndefined();
  });
});

describe("moistureFrom", () => {
  it("SPC и декинг → баня (решение 3)", () => {
    expect(moistureFrom("vinyl", "TARKETT REAL SPC 50 OAK")).toMatchObject({ value: "bathroom", source: "name" });
    expect(moistureFrom("decking", "ДЕКИНГ")?.value).toBe("bathroom");
  });
  it("обикновен винил (LVT), изкуствена трева, стенни PVC → не знаем от данните", () => {
    expect(moistureFrom("vinyl", "LVT SKEMA STAR.K")).toBeUndefined();
    expect(moistureFrom("vinyl", "TARKETT ID CLASSICS LOOSE LAY 55")).toBeUndefined();
    expect(moistureFrom("turf", "ИЗКУСТВЕНА ТРЕВА LANO")).toBeUndefined();
    expect(moistureFrom("wall-pvc", "СТЕННИ PVC ПАНЕЛИ")).toBeUndefined();
  });
  it("ламинат с Aqua/Hydro → кухня и коридор", () => {
    expect(moistureFrom("laminate", "BALTERIO VITALITY JUMBO AQUA 4V")).toMatchObject({ value: "kitchen", source: "name" });
    expect(moistureFrom("laminate", "BERRY ALLOC CHATEAU HIDRO + 4V")?.value).toBe("kitchen");
  });
  it("обикновен ламинат и паркет → не е за влажни помещения", () => {
    expect(moistureFrom("laminate", "KRONOSPAN X")?.value).toBe("none");
    expect(moistureFrom("parquet", "KAHRS")?.value).toBe("none");
  });
  it("за мокет, инструменти и др. → нищо", () => {
    expect(moistureFrom("tool", "X")).toBeUndefined();
  });
});

describe("plankKindFrom", () => {
  it("рибена кост и шеврон от начина на редене", () => {
    expect(plankKindFrom({ "Тип на редене": "Рибена кост- клик" }, {}, "parquet")?.value).toBe("herringbone");
    expect(plankKindFrom({ "Тип на редене": "Chevron" }, {}, "parquet")?.value).toBe("herringbone");
  });
  it("плочка: формат „Плочка“ или почти квадрат", () => {
    expect(plankKindFrom({ Формат: "Плочка" }, {}, "vinyl")?.value).toBe("tile");
    expect(plankKindFrom({}, { lengthMm: 600, widthMm: 600 }, "wall-panel")?.value).toBe("tile");
  });
  it("широка ≥ 180 мм, тясна < 180 мм", () => {
    expect(plankKindFrom({}, { lengthMm: 2200, widthMm: 270 }, "parquet")?.value).toBe("wide");
    expect(plankKindFrom({}, { lengthMm: 1383, widthMm: 120 }, "laminate")?.value).toBe("narrow");
  });
  it("3S/2S (няколко ленти на дъската) изглежда тясна", () => {
    expect(plankKindFrom({ "Вид на дъската": "3S" }, { lengthMm: 2200, widthMm: 207 }, "parquet")?.value).toBe("narrow");
  });
  it("мокет на ролка няма вид", () => {
    expect(plankKindFrom({}, {}, "carpet")).toBeUndefined();
  });
});

describe("brandName", () => {
  it("чисти юридически и рекламни добавки", () => {
    expect(brandName("BerryAlloc® NV")).toBe("Berry Alloc");
    expect(brandName("Balterio® Laminate Flooring")).toBe("Balterio");
    expect(brandName("Skema Flooring")).toBe("Skema");
    expect(brandName("Kahrs Flooring")).toBe("Kährs");
    expect(brandName("Tarkett")).toBe("Tarkett");
    expect(brandName(undefined)).toBeNull();
  });
});

describe("colorNameFrom", () => {
  it("маха марката, колекцията, фаската, размерите и кода", () => {
    expect(colorNameFrom("SKEMA LUMBERTECH VARNISH 270 2V ROVERE CONERO 1443", "Skema", "Lumbertech Varnish")).toBe("Rovere Conero");
    expect(colorNameFrom("BALTERIO VITALITY JUMBO AQUA 4V 8mm OAK LOFT JUM00430APL", "Balterio", "Vitality Jumbo Aqua 4V")).toBe("Oak Loft");
    expect(colorNameFrom("KAHRS ARTISAN 190/1900 OAK STRAW 4V", "Kährs", "Artisan")).toBe("Oak Straw");
    expect(colorNameFrom("BERRY ALLOC CADENZA 4V ALLEGRO LIGHT GREY 1804/1920", "Berry Alloc", "Cadenza 4V")).toBe("Allegro Light Grey");
  });
  it("маха вида на продукта на български", () => {
    expect(colorNameFrom("ДЕКИНГ SKEMA MARINA REAL TEAK", "Skema", "Marina")).toBe("Real Teak");
  });
  it("колекция с тире и наклонени черти", () => {
    expect(colorNameFrom("SKEMA K-UNO HYDRO PLUS 4V ROVERE CALIFORNIA 535", "Skema", "K-Uno Hydro Plus")).toBe("Rovere California");
    expect(colorNameFrom("МОКЕТ BALTA/ ITC APOLLO 098", "ITC", "Apollo")).toBe("098");
  });
  it("мокет с номер за цвят", () => {
    expect(colorNameFrom("МОКЕТ ITC APOLLO 198", "ITC", "Apollo")).toBe("198");
  });
  it("връща null, когато не остава нищо", () => {
    expect(colorNameFrom("МОКЕТ DESSO ESSENCE", "Desso", "Essence")).toBeNull();
  });
});

describe("размер с „mm“ залепено и марка FN Neuhofer (акустичните панели)", () => {
  it("„573/573/19mm“ се чете като размер", () => {
    expect(formatFrom("FN NEUHOFER АКУСТИЧЕН ПАНЕЛ DPRINT 573/573/19mm", {})).toEqual({ widthMm: 573, lengthMm: 573, thicknessMm: [19] });
  });
  it("марката „FNNeuhofer Holz“ → „FN Neuhofer“ и не влиза в цвета", () => {
    expect(brandName("FNNeuhofer Holz")).toBe("FN Neuhofer");
    expect(colorNameFrom("FN NEUHOFER АКУСТИЧЕН ПАНЕЛ DPRINT 573/573/19mm", "FN Neuhofer", "Dprint")).toBeNull();
  });
});

describe("още формати и имена от пълните данни", () => {
  it("ESCO: „дебелина x ширина x дължина“ (14/3x100x600, 20x120x600, 20x185)", () => {
    expect(formatFrom("ESCO KOLONIAL CHEVRON 45° 3-СЛОЕН ПАРКЕТ ДЪБ 14/3x100x600", {})).toEqual({ widthMm: 100, lengthMm: 600, thicknessMm: [14] });
    expect(formatFrom("ESCO PELGRIM HERRINGBONE МАСИВЕН ПАРКЕТ ДЪБ 20x120x600", {})).toEqual({ widthMm: 120, lengthMm: 600, thicknessMm: [20] });
    expect(formatFrom("ESCO HARFA VINTAGE HERRINGBONE 3-СЛОЕН ПАРКЕТ ДЪБ 14/3x100-120x600", {})).toEqual({ widthMm: 100, lengthMm: 600, thicknessMm: [14] });
    expect(formatFrom("ESCO HARFA VINTAGE 1S МАСИВЕН ПАРКЕТ ДЪБ 20x185", {})).toEqual({ widthMm: 185, thicknessMm: [20] });
  });
  it("„BALTA/“ (фирмата майка на ITC) не е цвят", () => {
    expect(colorNameFrom("МОКЕТ BALTA/ ITC APOLLO 098", "ITC", "Apollo")).toBe("098");
  });
  it("„ОАК“, изписано на кирилица в латинско име → „Oak“", () => {
    expect(colorNameFrom("YLES FOLIA 537/190/15 ОАК HARENA BR TRAME", "Skema", "Yles Folia")).toBe("Oak Harena Br Trame");
  });
});

describe("размер „дължина/ширина/дебелина“ (Skema Yles)", () => {
  it("ширината е по-малката страна", () => {
    expect(formatFrom("YLES FOLIA 537/190/15 OAK HARENA BR TRAME", {})).toEqual({ widthMm: 190, lengthMm: 537, thicknessMm: [15] });
    expect(formatFrom("YLES KROSS M 540/90/15 OAK NEUTRA BR TRAME 0001", {})).toEqual({ widthMm: 90, lengthMm: 540, thicknessMm: [15] });
  });
});
