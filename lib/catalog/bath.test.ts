import { describe, expect, it } from "vitest";
import { FINISH_IDS, finishGroup, finishOf, isShowerPart, tileShapeOf } from "./bath";
import type { Series, Variant } from "./types";

const v = (format: Variant["format"]): Variant => ({
  id: "v",
  slug: "v",
  code: "v",
  name: "v",
  colorName: null,
  format,
  formatLabel: null,
  images: [],
  price: null,
  oldPrice: null,
  secondaryPrice: null,
  isPromo: false,
  availability: "unknown",
  visualizer: { textureUrl: null, textureSizeMm: null, layingPattern: null, gloss: null, cutoutUrl: null },
});
const s = (attributes: Record<string, string>, formats: Variant["format"][] = [{}]): Series => ({
  id: "s",
  slug: "s",
  name: "s",
  brand: null,
  collection: null,
  sectionId: "bath",
  categoryId: "cat-106",
  description: "",
  characteristics: {},
  attributes,
  variants: formats.map(v),
  priceFrom: null,
  groupingConfident: true,
});

describe("finishGroup: покритието на човешки език (преглед В1)", () => {
  it("всичките 28 стойности от данните влизат в група", () => {
    const raw = [
      "хром", "черен мат", "бял гланц", "supersteel", "шлифован warm sunset", "шлифован hard graphite", "шлифован cool sunrise",
      "бял мат", "cool sunrise", "warm sunset", "phantom black", "черна коприна", "неръждаема стомана", "шлифован бронз", "бял",
      "hard graphite", "шлифован черен хром", "черен", "сив", "розово злато", "шлифовано злато", "титаниево черно",
      "шлифован титаниево черно", "злато", "шлифован никел", "хром мат", "дърво", "шлифован месинг",
    ];
    for (const r of raw) expect(finishGroup(r), r).toBeDefined();
  });

  it("групите по цвят", () => {
    expect(finishGroup("Хром")).toBe("hrom");
    expect(finishGroup("хром мат")).toBe("hrom");
    expect(finishGroup("черен мат")).toBe("cherno");
    expect(finishGroup("Phantom Black")).toBe("cherno");
    expect(finishGroup("шлифован черен хром")).toBe("grafit");
    expect(finishGroup("hard graphite")).toBe("grafit");
    expect(finishGroup("бял гланц")).toBe("byalo");
    expect(finishGroup("supersteel")).toBe("stomana");
    expect(finishGroup("шлифован никел")).toBe("stomana");
    expect(finishGroup("cool sunrise")).toBe("zlato");
    expect(finishGroup("шлифован месинг")).toBe("zlato");
    expect(finishGroup("warm sunset")).toBe("rozovo-zlato");
    expect(finishGroup("шлифован бронз")).toBe("bronz");
    expect(finishGroup("непознато")).toBeUndefined();
  });

  it("всяка група има id в списъка", () => {
    expect(new Set(FINISH_IDS).size).toBe(FINISH_IDS.length);
  });

  it("finishOf чете полето „Покритие“ на серията", () => {
    expect(finishOf(s({ Покритие: "черен мат" }))).toBe("cherno");
    expect(finishOf(s({}))).toBeUndefined();
  });
});

describe("tileShapeOf: вид на плочката по истинския размер", () => {
  it("квадратна, правоъгълна, тип дъска; без размер → не знаем", () => {
    expect(tileShapeOf(s({}, [{ widthMm: 600, lengthMm: 600 }]))).toEqual(["kvadratni"]);
    expect(tileShapeOf(s({}, [{ widthMm: 595, lengthMm: 595 }]))).toEqual(["kvadratni"]);
    expect(tileShapeOf(s({}, [{ widthMm: 600, lengthMm: 1200 }]))).toEqual(["pravoagalni"]);
    expect(tileShapeOf(s({}, [{ widthMm: 200, lengthMm: 1200 }]))).toEqual(["daska"]);
    expect(tileShapeOf(s({}, [{}]))).toBeUndefined();
  });

  it("серия с няколко размера има няколко вида", () => {
    expect(tileShapeOf(s({}, [{ widthMm: 600, lengthMm: 600 }, { widthMm: 600, lengthMm: 1200 }]))?.sort()).toEqual(["kvadratni", "pravoagalni"]);
  });
});

describe("isShowerPart", () => {
  const p = (name: string, categoryId = "cat-340") => isShowerPart({ name, categoryId });
  it("държачи, рамена, колена и шлаухи за душ са части", () => {
    expect(p("Държач за душ глава 400мм. A5B0950C00")).toBe(true);
    expect(p("Право рамо за душ глава Brushed Titanium Black A5B0250NM0")).toBe(true);
    expect(p("Право рамо за душ глава монтаж на тавана Black Matt A5B0550NB0")).toBe(true);
    expect(p("Hansgrohe Fixfit Q стенно коляно с окачалка 26887000")).toBe(true);
    expect(p("Roca Flex шлаух 1.5м , Titanium Black A5B2118CN0")).toBe(true);
  });
  it("пита, глава, комплект и хигиенен душ не са части", () => {
    expect(p("Душ глава Titanium Black 300мм A5B3950CN0")).toBe(false);
    expect(p("Hansgrohe Raindance Select S душ пита 240mm 2jet с рамо 390mm 26466000")).toBe(false);
    expect(p("Hansgrohe Croma Select S душ комплект - ръчен душ, окачване 90см, шлаух 160см 26572400")).toBe(false);
    expect(p("Ideal Standard Idealspray хигиенен душ с шлаух B0924AA")).toBe(false);
  });
  it("само в „Душове и душ системи“", () => {
    expect(p("Roca Tempo държач за тоалетна четка A817036001", "cat-336")).toBe(false);
  });
});
