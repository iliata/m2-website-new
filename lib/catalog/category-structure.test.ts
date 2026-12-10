import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { categoryByName, mergeSeries, placeSeries, restructureCategories, type CategoryStructure } from "./category-structure";
import { CategoryTree, anyCategoryHref, subcategoryHref, subcategoryPages } from "./routes";
import type { Category, Series } from "./types";

const rules = JSON.parse(readFileSync(path.join(process.cwd(), "data/category-structure.json"), "utf8")) as CategoryStructure;
const source = JSON.parse(readFileSync(path.join(process.cwd(), "data/categories.source.json"), "utf8")) as Category[];
const words = rules.bath.words;

const s = (slug: string, name: string, categoryId: string, extra: Partial<Series> = {}) =>
  ({ id: slug, slug, name, categoryId, sectionId: "bath", attributes: {}, variants: [{ id: `${slug}-v` }], priceFrom: null, ...extra }) as unknown as Series;

describe("подредбата на категориите", () => {
  it("е идемпотентна и вдига подкатегориите на банята на първо ниво", () => {
    const once = restructureCategories(source, rules);
    expect(restructureCategories(once, rules)).toEqual(once);
    const tree = new CategoryTree(once);
    expect(tree.get("cat-346")?.parentId).toBeNull();
    expect(tree.get("cat-347")?.parentId).toBe("cat-280");
    expect(tree.get("cat-280")?.childPages).toBe(true);
    expect(tree.get("cat-m2-ogledala")?.sectionId).toBe("bath");
    expect(tree.get("cat-m2-komplekti")?.parentId).toBe("cat-280");
  });

  it("дава адрес на подкатегориите на „Санитарен фаянс“ и ?vid= на останалите", () => {
    const tree = new CategoryTree(restructureCategories(source, rules));
    expect(subcategoryHref(tree.get("cat-347")!, tree)).toBe("/banya/sanitaren-fayans/toaletni-chinii");
    expect(anyCategoryHref(tree.get("cat-346")!, tree)).toBe("/banya/smesiteli");
    expect(anyCategoryHref(tree.get("cat-63")!, tree)).toBe("/steni/stenni-oblitsovki?vid=paneli");
    expect(subcategoryPages(tree, [{ categoryId: "cat-347" }]).map((c) => c.slug)).toEqual(["toaletni-chinii"]);
  });

  it("решава по първата дума за вид в името", () => {
    expect(categoryByName("Grohe Essence смесител за вана", words)).toBe("cat-346");
    expect(categoryByName("Hansgrohe клик за умивалник с преливник", words)).toBe("cat-350");
    expect(categoryByName("Grohe Rainshower Aqua Pure термостатна душ система", words)).toBe("cat-340");
    expect(categoryByName("Ideal Standard сифон за поддушово корито", words)).toBe("cat-350");
    expect(categoryByName("Grohe ъглов вентил (вкр) 1/2:3/8", words)).toBe("cat-344");
    expect(categoryByName("Ideal Standard Ultra Flat New поддушово корито 80*80", words)).toBe("cat-351");
    expect(categoryByName("Grohe Cube Ceramic умивалник 50 см с отвор за смесител", words)).toBe("cat-348");
    expect(categoryByName("Grohe Grohe Sense Guard интелигентен контрол на водата", words)).toBeUndefined();
  });

  it("мести по името, после по „Тип“ от стария сайт; комплектите с тоалетна отделно; без доказателство — за преглед", () => {
    const cats = restructureCategories(source, rules);
    const list = [
      s("a", "Grohe Essence смесител за вана", "cat-280", { attributes: { Тип: "Вани" } }),
      s("b", "Grohe Atrio 40000", "cat-280", { attributes: { Тип: "Аксесоари" } }),
      s("c", "Grohe Sense Guard 22500LN0", "cat-280", { attributes: { Тип: "Други" } }),
      s("d", "Промо комплект Roca The Gap стр. Duplo S + окач. WC The Gap + седалка", "cat-335"),
      s("e", "Hansgrohe Addstoris увеличително огледало", "cat-342"),
      s("f", "Roca шкаф с огледало", "cat-342"),
      s("g", "Roca Ona вана", "cat-338"),
      s("h", "Промо комплект Grohe Solido стр-ра + конзолна т.ч. Bau Ceramic Rimless и капак", "cat-347"),
      s("i", "Tesi стояща тоалетна чиния за WC комплект T008701", "cat-347"),
      s("j", "Tesi Rimls+ конзолна тоалетна чиния T4932V1", "cat-347"),
    ];
    const report = placeSeries(list, rules, cats);
    expect(list.map((x) => x.categoryId)).toEqual(["cat-346", "cat-336", "cat-280", "cat-m2-komplekti", "cat-m2-ogledala", "cat-342", "cat-338", "cat-m2-komplekti", "cat-347", "cat-347"]);
    expect(report.review.map((x) => x.slug)).toEqual(["c"]);
    expect(report.conflicts.map((x) => x.slug)).toEqual(["a"]);
  });

  it("мести стени и навън в своя раздел и слива повторената серия", () => {
    const cats = restructureCategories(source, rules);
    const list = [
      s("labor-legno-hyperdeck-wall-panel", "Labor Legno Hyperdeck", "cat-63", { sectionId: "walls" }),
      s("x", "Skema Marina", "cat-66", { sectionId: "outdoor" }),
      s("gerflor-mural-calypso", "Gerflor Mural Calypso", "cat-62", { sectionId: "walls", priceFrom: { amount: 17.89 } as Series["priceFrom"] }),
      s("gerflor-wall-mural-calypso", "Gerflor Wall Mural Calypso", "cat-300", { sectionId: "walls" }),
    ];
    placeSeries(list, rules, cats);
    expect(list[0]).toMatchObject({ categoryId: "cat-m2-facade", sectionId: "outdoor" });
    expect(list[1].categoryId).toBe("cat-65");
    const merged = mergeSeries(list, rules);
    expect(merged.map((x) => x.slug)).not.toContain("gerflor-mural-calypso");
    expect(merged.find((x) => x.slug === "gerflor-wall-mural-calypso")).toMatchObject({ variants: [{}, {}], priceFrom: { amount: 17.89 } });
  });
});
