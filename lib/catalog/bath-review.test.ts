import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { bathReviewQueue, namedChild, type BathReviewRules } from "./bath-review";
import type { Category, Series } from "./types";

const rules = JSON.parse(readFileSync("data/bath-review-rules.json", "utf8")) as BathReviewRules;
const cats = (["Тоалетни чинии", "Казанчета и структури", "Бидета", "Умивалници", "Смесители", "Душове и душ системи", "Вани", "Мебели", "Аксесоари", "Резервни части", "Промо комплекти"] as const)
  .map((name, index) => ({ id: `c${index}`, name, slug: `s${index}`, parentId: "cat-280", order: index, sectionId: "bath" }) as unknown as Category);
const id = (name: string) => cats.find((category) => category.name === name)!.id;
const one = (slug: string, name: string, category: string): Series => ({ id: slug, slug, name, categoryId: category === "parent" ? "cat-280" : id(category), sectionId: "bath", variants: [] }) as unknown as Series;

describe("прегледът на Баня: какво казва името", () => {
  it("гледа най-ранната дума за изделие", () => {
    expect(namedChild("Hansgrohe Vivenis смесител за мивка 250", rules)?.child).toBe("Смесители");
    expect(namedChild("Roca Meridian окачена тоалетна чиния Rimless", rules)?.child).toBe("Тоалетни чинии");
    expect(namedChild("Grohe Rsh Smart Active душ глава 310 с рамо", rules)?.child).toBe("Душове и душ системи");
    expect(namedChild("Grohe промопакет Rapid Sl 3 в 1 структура за вграждане + бутон", rules)?.child).toBe("Промо комплекти");
  });

  it("дума след предлог казва за какво е изделието, не какво е", () => {
    expect(namedChild("Access Comfort дръжка за вана 600мм", rules)).toBeUndefined();
    expect(namedChild("Roca Unik мебел с умивалник 60", rules)?.child).toBe("Мебели");
    expect(namedChild("Click-clack клапан за умивалник", rules)).toBeUndefined();
  });

  it("търси само в началото на дума и не предлага за име без дума за изделие", () => {
    expect(namedChild("Ideal Standard Tesi с бидетна арматура", rules)).toBeUndefined();
    expect(namedChild("Roca Luna кръгло огледало ф80", rules)).toBeUndefined();
  });
});

describe("прегледът на Баня: опашката", () => {
  const series = [
    one("a", "Grohe Rsh душ глава 310", "parent"),
    one("b", "Roca Luna кръгло огледало ф80", "parent"),
    one("c", "Access тоалетно казанче с двоен бутон", "Тоалетни чинии"),
    one("d", "Hansgrohe смесител за умивалник", "Смесители"),
    one("e", "Grohe държач за душ", "Душове и душ системи"),
    one("f", "Grohe пълнещ вентил за казанче", "Резервни части"),
    one("g", "Egger ламинат", "Смесители"),
  ];
  (series[6] as { sectionId: string }).sectionId = "floors";
  const queue = bathReviewQueue(series, cats, rules);

  it("без подкатегория: с предложение, когато името го казва, иначе без", () => {
    expect(queue.filter((item) => item.kind === "unplaced").map((item) => [item.slug, item.suggestedId])).toEqual([["a", id("Душове и душ системи")], ["b", undefined]]);
  });

  it("името сочи друга: само когато не споменава своята подкатегория; резервните части не се гледат", () => {
    expect(queue.filter((item) => item.kind === "mismatch").map((item) => [item.slug, item.suggestedId, item.evidence])).toEqual([["c", id("Казанчета и структури"), "казанче"]]);
  });

  it("решеният от собственика продукт излиза от опашката", () => {
    expect(bathReviewQueue(series, cats, rules, new Set(["a", "c"])).map((item) => item.slug)).toEqual(["b"]);
  });
});
