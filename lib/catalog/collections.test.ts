import { describe, expect, it } from "vitest";
import { collectionKeyOf, collectionOf, detect, groupCollections, sharedAttributes, suggestNames, type CollectionRules } from "./collections";
import type { Series } from "./types";

const rules: CollectionRules = {
  version: 1, minModels: 2, minEvidence: 3, fieldRoots: ["tiles"], nameRoots: ["sanitary"],
  brands: ["Grohe", "Roca", "Ideal Standard"], skipWords: ["промо"], stopWords: ["universal"], joinWords: ["the"],
  aliases: { Grohe: { essnce: "Essence" } },
  names: { Grohe: ["Essence", "Allure"], Roca: ["The Gap", "Inspira", "Tempo"], "Ideal Standard": ["Tempo", "Connect"] },
  assign: { manual: "Grohe|Atrio", out: "-" },
};
const series = (id: string, name: string, extra: Partial<Series> = {}): Series =>
  ({ id, slug: id, name, brand: null, categoryId: "faucets", attributes: {}, variants: [{}], ...extra }) as unknown as Series;
const rootOf = (id: string) => (id === "tiles" || id === "tiles-sub" ? "tiles" : id === "floors" ? "floors" : "sanitary");

describe("правилата за колекциите", () => {
  it("името след марката е колекция само когато е в списъка с познати имена", () => {
    expect(detect("Grohe Essence смесител за умивалник", "Grohe", rules).ref).toMatchObject({ brand: "Grohe", name: "Essence", label: "Grohe Essence", key: collectionKeyOf("Grohe", "Essence") });
    expect(detect("Grohe Blabla смесител", "Grohe", rules)).toMatchObject({ reason: "no-name", brand: "Grohe" });
  });

  it("поправя известните грешки в изписването и прескача кодове и служебни думи", () => {
    expect(detect("ПРОМО Grohe 23462001 Essnce смесител", null, rules).ref?.label).toBe("Grohe Essence");
  });

  it("име от две думи („The Gap“) е едно име", () => {
    expect(detect("Roca The Gap тоалетна чиния", "Roca", rules).ref?.name).toBe("The Gap");
  });

  it("без марка: приема името само ако е на точно една марка", () => {
    expect(detect("Inspira Round умивалник", null, rules).ref).toMatchObject({ brand: "Roca", name: "Inspira", source: "start" });
    // Tempo е колекция и на Roca, и на Ideal Standard: не се гадае
    expect(detect("Tempo смесител", null, rules)).toMatchObject({ reason: "ambiguous" });
    expect(detect("Смесител за кухня", null, rules).reason).toBe("no-brand");
  });

  it("ръчното решение от панела и от файла с правилата има предимство", () => {
    expect(collectionOf(series("manual", "Нещо без марка"), rootOf, rules).ref?.label).toBe("Grohe Atrio");
    expect(collectionOf(series("out", "Grohe Essence смесител", { brand: "Grohe" }), rootOf, rules).ref).toBeUndefined();
    expect(collectionOf(series("x", "Grohe Essence смесител", { brand: "Grohe", collectionRef: "Roca|Inspira" }), rootOf, rules).ref?.label).toBe("Roca Inspira");
  });

  it("плочките вземат колекцията от полето ѝ, а другите раздели нямат групи", () => {
    expect(collectionOf(series("t", "Angers 60/60", { brand: "Ceramica Rondine", collection: "Angers", categoryId: "tiles-sub" }), rootOf, rules).ref?.label).toBe("Ceramica Rondine Angers");
    expect(collectionOf(series("f", "Grohe Essence", { brand: "Grohe", categoryId: "floors" }), rootOf, rules)).toMatchObject({ reason: "none" });
  });

  it("групира в една категория; под прага продуктът остава сам, без доказателство отива за преглед", () => {
    const list = [
      series("a", "Grohe Essence смесител", { brand: "Grohe" }),
      series("b", "Grohe Essence душ", { brand: "Grohe" }),
      series("c", "Grohe Essence умивалник", { brand: "Grohe", categoryId: "basins" }),
      series("d", "Grohe Allure смесител", { brand: "Grohe" }),
      series("e", "Смесител за кухня"),
      series("f", "Tempo смесител"),
    ];
    const report = groupCollections(list, rootOf, rules);
    expect(report.collections.map((c) => [c.label, c.categoryId, c.members.length])).toEqual([["Grohe Essence", "faucets", 2]]);
    expect(report.bySeries.get("a")).toBe(report.collections[0]);
    expect(report.single.map((s) => s.id).sort()).toEqual(["c", "d"]);
    expect(report.review.map((r) => [r.series.id, r.reason])).toEqual([["e", "no-brand"], ["f", "ambiguous"]]);
  });

  it("предлага имена само с достатъчно доказателство и без спрените думи", () => {
    const list = [
      ...["1", "2", "3"].map((n) => series(n, `Grohe Atrio смесител ${n}`, { brand: "Grohe" })),
      ...["4", "5"].map((n) => series(n, `Grohe Rare смесител ${n}`, { brand: "Grohe" })),
      ...["6", "7", "8"].map((n) => series(n, `Grohe Universal маркуч ${n}`, { brand: "Grohe" })),
    ];
    expect(suggestNames(list, rules).Grohe).toEqual([{ name: "Atrio", count: 3 }]);
  });

  it("общото за всички модели: само редове с една и съща стойност навсякъде", () => {
    const members = [
      series("a", "A", { attributes: { Монтаж: "стоящ", Покритие: "хром", Тип: "Смесители" } }),
      series("b", "B", { attributes: { Монтаж: "стоящ", Покритие: "черно", Тип: "Смесители" } }),
    ];
    expect(sharedAttributes(members, ["Тип"])).toEqual([["Монтаж", "стоящ"]]);
  });
});
