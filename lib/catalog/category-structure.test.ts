import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { markUnlisted, placeByType, restructureCategories, type CategoryStructure } from "./category-structure";
import { CategoryTree, anyCategoryHref, isListed } from "./routes";
import type { Category, Product, Series } from "./types";

const read = <T>(rel: string) => JSON.parse(readFileSync(path.join(process.cwd(), rel), "utf8")) as T;
const rules = read<CategoryStructure>("data/category-structure.json");
const source = read<Category[]>("data/categories.source.json");

const product = (id: string, categoryId: string, type?: string, listedIn?: string[]): Product =>
  ({ id, name: `Продукт ${id}`, categoryId, listedIn: listedIn ?? [categoryId], attributes: type ? { Тип: type } : {} }) as unknown as Product;

describe("категориите на стария сайт (решение № 88)", () => {
  it("дървото остава точно това на стария сайт: само подкатегориите на „Санитарен фаянс“ получават свои страници", () => {
    const after = restructureCategories(source, rules);
    expect(after.map(({ id, name, slug, parentId, order, sectionId }) => ({ id, name, slug, parentId, order, sectionId }))).toEqual(
      source.map(({ id, name, slug, parentId, order, sectionId }) => ({ id, name, slug, parentId, order, sectionId })),
    );
    const tree = new CategoryTree(after);
    expect(tree.children("cat-280").map((c) => c.name)).toEqual([
      "Тоалетни чинии", "Казанчета и структури", "Части за вграждане", "Седалки и капаци", "Бидета", "Писоари", "Умивалници",
      "Сифони", "Смесители", "Душове и душ системи", "Вани", "Паравани и душ кабини", "Мебели", "Аксесоари", "Резервни части",
      "Промо комплекти", "Други",
    ]);
    expect(anyCategoryHref(tree.get("cat-346")!, tree)).toBe("/banya/sanitaren-fayans/smesiteli");
    expect(anyCategoryHref(tree.get("cat-66")!, tree)).toBe("/navan/deking?vid=deking-deking");
    expect(restructureCategories(after, rules)).toEqual(after);
  });

  it("продуктите само в „Санитарен фаянс“ отиват в подкатегорията по точното име от „Тип“, иначе остават", () => {
    const list = [
      product("a", "cat-280", "Смесители"),
      product("b", "cat-280", " душове и  душ системи"),
      product("c", "cat-280", "Комплекти (промо)"),
      product("d", "cat-280"),
      product("e", "cat-280", "Седалки"),
      // изброен в подкатегория на стария сайт: не се пипа
      product("f", "cat-280", "Смесители", ["cat-280", "cat-336"]),
      // друга категория: не се пипа, дори „Тип“ да съвпада
      product("g", "cat-63", "Смесители"),
    ];
    const report = placeByType(list, source, rules);
    expect(list.map((p) => p.categoryId)).toEqual(["cat-346", "cat-340", "cat-280", "cat-280", "cat-280", "cat-280", "cat-63"]);
    expect(report.moved).toEqual({ "cat-346": 1, "cat-340": 1 });
    expect(report.review.map((r) => [r.id, r.type])).toEqual([["c", "Комплекти (промо)"], ["d", null], ["e", "Седалки"]]);
  });

  it("разпродажбата и аксесоарите към облицовките не са в списъците, но остават серии с адрес", () => {
    const series = [
      { slug: "x", categoryId: "cat-284" },
      { slug: "murso-soft", categoryId: "cat-63" },
      { slug: "y", categoryId: "cat-63", unlisted: "accessory" },
    ] as Series[];
    markUnlisted(series, rules);
    expect(series.map((s) => s.unlisted)).toEqual(["clearance", "accessory", undefined]);
    expect(series.filter(isListed).map((s) => s.slug)).toEqual(["y"]);
  });
});
