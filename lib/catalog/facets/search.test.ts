import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CategoryTree, isListed } from "../routes";
import type { Category, Series } from "../types";
import { alternatives, closest, distance, normalize, queryWords, search, toCyrillic, toLatin, type SearchRow } from "./search";
import { buildSearchRows } from "./search-index";

describe("нормализацията на заявката", () => {
  it("малки букви, без ударения, един интервал", () => {
    expect(normalize("  Kährs   Дъб ")).toBe("kahrs дъб");
    expect(normalize("Barański")).toBe("baranski");
  });

  it("жаргонът за класа: ак4, ac 4, AC-4 и „ас4“ с кирилски букви са едно и също", () => {
    for (const text of ["ак4", "ac 4", "AC-4", "ас4", "АК 4"]) expect(queryWords(`ламинат ${text}`)).toEqual(["ламинат", "ac4"]);
    expect(queryWords("клас 32")).toEqual(["клас", "32"]);
  });

  it("размерите: 60 х 60, 60*60 и 60×60 стават 60x60", () => {
    for (const text of ["60x60", "60 х 60", "60*60", "60×60"]) expect(queryWords(`гранитогрес ${text}`)).toEqual(["гранитогрес", "60x60"]);
  });

  it("думите без значение отпадат", () => {
    expect(queryWords("смесител за мивка черен")).toEqual(["смесител", "мивка", "черен"]);
    expect(queryWords("врата бяла със стъкло")).toEqual(["врата", "бяла", "стъкло"]);
  });

  it("латиница вместо кирилица и обратно", () => {
    expect(toCyrillic("vrata")).toBe("врата");
    expect(toCyrillic("laminat")).toBe("ламинат");
    expect(toCyrillic("shkaf")).toBe("шкаф");
    expect(toLatin("таркет")).toBe("tarket");
    expect(alternatives("vrata").map(([word]) => word)).toContain("врата");
    expect(alternatives("грое").map(([word]) => word)).toContain("grohe");
    expect(alternatives("мивка").map(([word]) => word)).toContain("умивалник");
    expect(alternatives("дъб").map(([word]) => word)).toEqual(expect.arrayContaining(["oak", "rovere"]));
  });

  it("разстоянието брои размяната на две съседни букви за една грешка", () => {
    expect(distance("ламинта", "ламинат", 2)).toBe(1);
    expect(distance("смисител", "смесител", 2)).toBe(1);
    expect(distance("паркет", "ламинат", 2)).toBeGreaterThan(2);
  });
});

const row = (id: string, n: string, t: string, b = "", s = "", code = id.toUpperCase()): SearchRow =>
  ({ id, h: `/x/${id}`, n, t, b, l: "details", f: { razdel: ["floors"] }, r: [], o: 0, x: [{ id: `v-${id}`, code, ld: 0 }], s });

describe("търсенето (измислени редове)", () => {
  const rows = [
    row("a", "Алфа Дъб Класик", "Ламинат", "Алфа", "ac4 клас 32"),
    row("b", "Алфа Орех", "Ламинат", "Алфа", "ac5 клас 33"),
    row("c", "Бета смесител за умивалник, черен мат", "Смесител", "Бета"),
    row("d", "Бета държач за смесител", "Аксесоар за баня", "Бета"),
    row("e", "Врата Гама", "Интериорна врата", "Гама", "стъкло"),
  ];
  const found = (q: string) => {
    const outcome = search(rows, q);
    return rows.filter((item) => outcome.scores.has(item.id)).sort((a, b) => outcome.scores.get(b.id)! - outcome.scores.get(a.id)!).map((item) => item.id);
  };

  it("всички думи трябва да се намерят", () => {
    expect(found("ламинат ак4")).toEqual(["a"]);
    expect(found("ламинат")).toEqual(["a", "b"]);
  });

  it("видът на продукта води: „смесител“ показва смесителите преди аксесоарите", () => {
    expect(found("смесител")).toEqual(["c", "d"]);
    expect(found("смесител за мивка черен")).toEqual(["c"]);
  });

  it("латиница, синоними и грешки", () => {
    expect(found("vrata")).toEqual(["e"]);
    expect(found("laminat oak")).toEqual(["a"]);
    const typo = search(rows, "смисител");
    expect(typo.corrected).toEqual([["смисител", "смесител"]]);
    expect(typo.scores.size).toBe(2);
    expect(closest("ламинта", rows)).toBe("ламинат");
  });

  it("когато няма продукт с всички думи, показва най-близките и го казва", () => {
    const outcome = search(rows, "врата розова стъкло");
    expect(outcome.partial).toBe(true);
    expect([...outcome.scores.keys()]).toEqual(["e"]);
    expect(search(rows, "хеликоптер").scores.size).toBe(0);
  });

  it("точен код води на продукта", () => {
    expect(search(rows, "C").exact).toBeUndefined();
    expect(search([...rows, row("f", "Делта", "Плочка", "", "", "AB-123")], "ab-123").exact).toBe("/x/f");
  });
});

/** Заявките от обхода (docs/research/cx-audit-2026-12.md) върху истинския каталог */
describe("заявките от обхода върху каталога", () => {
  const data = JSON.parse(readFileSync("data/catalog.json", "utf8")) as { series: Series[]; categories?: Category[] };
  const categories = (data.categories ?? JSON.parse(readFileSync("data/categories.json", "utf8"))) as Category[];
  const file = buildSearchRows(data.series.filter((series) => series.variants.length && isListed(series)), new CategoryTree(categories));
  const top = (q: string, n = 5) => {
    const outcome = search(file.rows, q);
    const list = file.rows.filter((item) => outcome.scores.has(item.id)).sort((a, b) => outcome.scores.get(b.id)! - outcome.scores.get(a.id)!);
    return { outcome, total: list.length, top: list.slice(0, n) };
  };
  const cases: [string, (item: SearchRow) => boolean, string][] = [
    ["ламинат ак4", (item) => item.t === "Ламинат", "ламинат"],
    ["spc", (item) => item.f.razdel.includes("floors"), "под"],
    ["дъб натурал", (item) => item.f.razdel.includes("floors"), "под"],
    ["grohe черен", (item) => item.b === "Grohe", "Grohe"],
    ["vrata", (item) => item.f.razdel.includes("doors"), "врата"],
    ["смесител за мивка черен", (item) => item.t === "Смесител", "смесител"],
    ["ламинта", (item) => item.t === "Ламинат", "ламинат"],
    ["laminat", (item) => item.t === "Ламинат", "ламинат"],
    ["паркет дъб", (item) => /паркет/iu.test(item.t), "паркет"],
    ["грое", (item) => item.b === "Grohe", "Grohe"],
    ["тоалетна чиния окачена", (item) => item.t === "Тоалетна чиния", "тоалетна чиния"],
    ["врата бяла със стъкло", (item) => item.f.razdel.includes("doors"), "врата"],
    ["hansgrohe", (item) => item.b === "Hansgrohe", "Hansgrohe"],
    ["гранитогрес 60x60", (item) => item.t === "Плочка", "плочка"],
    ["ac5", (item) => item.t === "Ламинат", "ламинат"],
    ["смисител", (item) => /смесител/iu.test(item.n), "смесител"],
    ["мивка", (item) => item.t === "Умивалник", "умивалник"],
    ["таркет", (item) => item.b === "Tarkett", "Tarkett"],
  ];
  it.each(cases)("„%s“ намира подходящи продукти", (q, relevant, what) => {
    const result = top(q);
    expect(result.total, `„${q}“ не намира нищо`).toBeGreaterThan(0);
    expect(result.top.filter(relevant).length, `първите резултати за „${q}“ трябва да са ${what}: ${result.top.map((item) => item.n).join(" | ")}`).toBeGreaterThanOrEqual(Math.min(4, result.top.length));
  });

  it("индексът за търсене остава под 4,5 MB (без компресия)", () => {
    expect(JSON.stringify(file).length).toBeLessThan(4.5 * 1024 * 1024);
  });
});

describe("индексът за търсене на две части", () => {
  it("главният файл носи данните за търсене и цената, а картите са по файлове и връщат пълния ред", async () => {
    const { splitSearch, searchCardFiles } = await import("./search-index");
    const data = JSON.parse(readFileSync("data/catalog.json", "utf8")) as { series: Series[] };
    const categories = JSON.parse(readFileSync("data/categories.json", "utf8"));
    const file = buildSearchRows(data.series.filter((series) => series.variants.length), new CategoryTree(categories));
    const { main, cards } = splitSearch(file);
    expect(main.rows).toHaveLength(file.rows.length);
    expect(searchCardFiles(file)).toHaveLength(cards.size);
    for (const [index, row] of main.rows.entries()) {
      const full = file.rows[index];
      // търсенето, филтрите и подредбата не зависят от картите
      expect([row.id, row.h, row.n, row.s, row.f, row.cv, row.x[0].p, row.x[0].op, row.x[0].f]).toEqual([full.id, full.h, full.n, full.s, full.f, full.cv, full.x[0].p, full.x[0].op, full.x[0].f]);
      expect(row.x[0].im).toBeUndefined();
      expect(cards.get(row.k!)?.cards[row.id]).toEqual(full.x[0]);
    }
    // главният файл е по-малък от целия индекс (по мрежата разликата е по-голяма: снимките не се компресират добре)
    expect(JSON.stringify(main).length).toBeLessThan(JSON.stringify(file).length * 0.9);
  });
});
