import { describe, expect, it } from "vitest";
import { deriveProductType, productTypeOf } from "./product-type";
import type { Category, Series } from "./types";

const cat = (slug: string, name: string, parentId: string | null = null): Category => ({ id: slug, slug, name, parentId, sectionId: null });
const series = (name: string, extra: Partial<Series> = {}) => ({ name, sectionId: "bath" as const, characteristics: {}, ...extra });
const table = {
  deking: "Декинг",
  "interiorni-vrati": "Интериорна врата",
  plochki: { label: "Плочка", inName: ["Гранитогрес", "Фаянс"] },
  sanitaria: "Санитария",
  smesiteli: "Смесител",
  vani: "Вана",
  drugi: null,
};

describe("deriveProductType: видът на продукта от категорията", () => {
  it("категорията от таблицата, в единствено число", () => {
    expect(deriveProductType(series("Skema Marina Pacto"), [cat("deking", "Декинг")], undefined, table)).toBe("Декинг");
  });

  it("колекция на латиница (вратите) се прескача до по-горната категория", () => {
    const doors = cat("interiorni-vrati", "Интериорни врати");
    expect(deriveProductType(series("Врата Venus Vera 3"), [cat("venus-vera", "Venus VERA"), doors], undefined, table)).toBe("Интериорна врата");
    expect(deriveProductType(series("X"), [cat("rezzo", "Rezzo (с и без фалц)"), doors], undefined, table)).toBe("Интериорна врата");
    expect(deriveProductType(series("X"), [cat("novosti", "Venus новости 2026"), doors], undefined, table)).toBe("Интериорна врата");
  });

  it("нова категория, която я няма в таблицата: името ѝ от данните", () => {
    expect(deriveProductType(series("X"), [cat("ogledala", "Огледала (с осветление)"), cat("sanitaria", "Санитарен фаянс")], undefined, table)).toBe("Огледала");
    expect(deriveProductType(series("X"), [cat("pvc-rolki", "PVC ролки")], undefined, table)).toBe("PVC ролки");
  });

  it("категория „Други“ не казва нищо → по-горната категория", () => {
    expect(deriveProductType(series("Клик"), [cat("drugi", "Други"), cat("sanitaria", "Санитарен фаянс")], undefined, table)).toBe("Санитария");
  });

  it("по-точен вид само когато го има в името на продукта", () => {
    const tiles = [cat("plochki", "Плочки")];
    expect(deriveProductType(series("Blustyle Elite 60/60 гранитогрес"), tiles, undefined, table)).toBe("Гранитогрес");
    expect(deriveProductType(series("Roca Weekend 21.4/61 ФАЯНС"), tiles, undefined, table)).toBe("Фаянс");
    expect(deriveProductType(series("Love Ceramic Native 20/100"), tiles, undefined, table)).toBe("Плочка");
  });

  it("видовете на подкатегориите, ако името ги казва; „за вана“ е предназначение, не вид", () => {
    const root = [cat("sanitaria", "Санитарен фаянс")];
    const children = () => [cat("smesiteli", "Смесители"), cat("vani", "Вани")];
    expect(deriveProductType(series("Grohe Atrio висок смесител за умивалник"), root, children, table)).toBe("Смесител");
    expect(deriveProductType(series("Grohe термостатен смесител за вана"), root, children, table)).toBe("Смесител");
    expect(deriveProductType(series("Grohe Conceto чучур за вана"), root, children, table)).toBe("Санитария");
    expect(deriveProductType(series("Roca Ariane овална вана 165"), root, children, table)).toBe("Вана");
    expect(deriveProductType(series("Roca диВана"), root, children, table)).toBe("Санитария");
  });

  it("без категория: материалът, ако е сигурен; накрая разделът", () => {
    expect(deriveProductType(series("X", { sectionId: "floors", characteristics: { material: { value: "laminate", source: "category", confident: true } } }), [])).toBe("Ламинат");
    expect(deriveProductType(series("X", { sectionId: "floors", characteristics: { material: { value: "laminate", source: "text", confident: false } } }), [])).toBe("Подове");
  });
});

describe("productTypeOf", () => {
  it("видът от данните (източникът го подава) има предимство", () => {
    expect(productTypeOf(series("X", { productType: " Гранитогрес " }))).toBe("Гранитогрес");
  });
  it("без поле: не остава празно", () => {
    expect(productTypeOf(series("X", { sectionId: "doors" }))).toBe("Врати");
  });
});
