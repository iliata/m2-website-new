import { describe, expect, it } from "vitest";
import { activeCount, chips, clearAll, clearGroup, emptyState, parseState, pick, run, slim, stateHref, stateQuery, toggle } from "./engine";
import { onlyListingParams } from "./keys";
import type { FacetDef, IndexRow, IndexVariant } from "./types";

/** Измислени редове: имената и цените не са от каталога */
const v = (id: string, extra: Partial<IndexVariant> = {}): IndexVariant => ({ id, code: id.toUpperCase(), ld: 0, im: `/img/${id}.jpg`, ...extra });
const row = (id: string, f: Record<string, string[]>, x: IndexVariant[], extra: Partial<IndexRow> = {}): IndexRow =>
  ({ id, h: `/podove/demo/${id}`, n: `Серия ${id}`, t: "Демо", l: "boards", f, r: [0], o: Number(id.replace(/\D/g, "")) || 0, x, ...extra });

const rows: IndexRow[] = [
  row("a1", { marka: ["alfa"], vid: ["laminat"], za: ["kuhnya-banya", "-otoplenie"], klas: ["32"] }, [
    v("a1w", { p: [20, "м²"], f: { ton: ["light"] } }),
    v("a1d", { p: [40, "м²"], f: { ton: ["dark"], promo: ["da"] }, op: 50 }),
  ], { d: 300 }),
  row("a2", { marka: ["alfa"], vid: ["vinil"], za: ["kuhnya-banya", "otoplenie"], klas: ["33"] }, [v("a2g", { p: [30, "м²"], f: { ton: ["grey"] } })], { d: 100 }),
  row("b3", { marka: ["beta"], vid: ["laminat"], klas: ["32"] }, [v("b3l", { p: [10, "м²"], f: { ton: ["light"] } })], { d: 200 }),
  row("b4", { marka: ["beta"], vid: ["parket"] }, [v("b4n", { f: { ton: ["natural"] } })]),
  row("c5", { marka: ["gama"], vid: ["laminat"], za: ["-kuhnya-banya"] }, [v("c5x", { p: [5, "бр."] })]),
];
const defs: FacetDef[] = [
  { key: "vid", label: "Вид", level: "s", kind: "check", min: 0, options: [{ v: "laminat", l: "Ламинат" }, { v: "vinil", l: "Винил" }, { v: "parket", l: "Паркет" }] },
  { key: "marka", label: "Марка", level: "s", kind: "check", min: 0, options: [{ v: "alfa", l: "Алфа" }, { v: "beta", l: "Бета" }, { v: "gama", l: "Гама" }] },
  { key: "za", label: "Подходящ за", level: "s", kind: "check", mode: "and", min: 0, unknown: true, options: [{ v: "kuhnya-banya", l: "За кухня и баня" }, { v: "otoplenie", l: "С подово отопление" }] },
  { key: "klas", label: "Клас", level: "s", kind: "check", min: 0.6, unknown: true, options: [{ v: "32", l: "Клас 32" }, { v: "33", l: "Клас 33" }] },
  { key: "ton", label: "Тон", level: "v", kind: "swatch", min: 0.6, unknown: true, options: [{ v: "light", l: "Светъл" }, { v: "grey", l: "Сив" }, { v: "dark", l: "Тъмен" }, { v: "natural", l: "Естествен" }] },
  { key: "promo", label: "Промоция", level: "v", kind: "check", min: 0, options: [{ v: "da", l: "Само в промоция" }] },
];
const state = (query: string) => parseState(new URLSearchParams(query));
const ids = (query: string) => run(rows, defs, state(query)).items.map((item) => item.row.id);

describe("подборът", () => {
  it("в една група е „или“, между групите е „и“", () => {
    expect(ids("marka=alfa,beta").sort()).toEqual(["a1", "a2", "b3", "b4"]);
    expect(ids("marka=alfa,beta&vid=laminat").sort()).toEqual(["a1", "b3"]);
    expect(ids("marka=gama&vid=vinil")).toEqual([]);
  });

  it("филтрите на ниво вариант трябва да са изпълнени от един и същ вариант", () => {
    // серия a1 има светъл вариант и тъмен вариант в промоция: „светъл и в промоция“ не е нито един от тях
    expect(ids("ton=light&promo=da")).toEqual([]);
    expect(ids("ton=dark&promo=da")).toEqual(["a1"]);
    const result = run(rows, defs, state("ton=dark"));
    expect(result.items[0].variants).toEqual([1]);
  });

  it("цената важи за варианта и в избраната мярка; без цена не влиза", () => {
    expect(ids("ot=15&do=35").sort()).toEqual(["a1", "a2"]);
    expect(ids("do=12")).toEqual(["b3"]);
    expect(ids("do=12&merka=piece")).toEqual(["c5"]);
    // тъмният вариант на a1 струва 40: „тъмен до 35“ няма
    expect(ids("ton=dark&do=35")).toEqual([]);
  });

  it("групата с „и“ иска всички избрани свойства; известното „не“ отпада", () => {
    expect(ids("za=kuhnya-banya").sort()).toEqual(["a1", "a2"]);
    expect(ids("za=kuhnya-banya,otoplenie")).toEqual(["a2"]);
  });

  it("серия без данни за активен филтър не минава, но се брои отделно и може да се покаже", () => {
    const strict = run(rows, defs, state("za=kuhnya-banya"));
    // b3 и b4 нямат данни за влагата; c5 е известно „не“
    expect(strict.unknown).toEqual([{ key: "za", label: "Подходящ за", count: 2 }]);
    const lenient = run(rows, defs, state("za=kuhnya-banya&bez=za"));
    expect(lenient.items.map((item) => item.row.id).sort()).toEqual(["a1", "a2", "b3", "b4"]);
    expect(lenient.unknown).toEqual([]);
    // старото име на параметъра
    expect(state("za=kuhnya-banya&bez-info=za").bez).toEqual(["za"]);
  });

  it("търсене по име или код в списъка", () => {
    expect(ids("tarsi=b3l")).toEqual(["b3"]);
    expect(ids("tarsi=серия a")).toEqual(["a1", "a2"]);
  });
});

describe("броячите", () => {
  it("броят до стойност е колко серии остават, ако тя се избере при останалите избрани групи", () => {
    const result = run(rows, defs, state("vid=laminat"));
    const counts = Object.fromEntries(result.facets.map((view) => [view.def.key, view.counts]));
    // в своята група броят не се влияе от избора в нея („или“)
    expect(counts.vid).toEqual({ laminat: 3, vinil: 1, parket: 1 });
    expect(counts.marka).toEqual({ alfa: 1, beta: 1, gama: 1 });
    expect(counts.ton).toEqual({ light: 2, dark: 1 });
  });

  it("броят на вариантните стойности зачита другите вариантни филтри", () => {
    const result = run(rows, defs, state("promo=da"));
    const ton = result.facets.find((view) => view.def.key === "ton")!;
    expect(ton.counts).toEqual({ dark: 1 });
  });

  it("при „и“ се броят само сериите, които носят и вече избраните свойства", () => {
    const result = run(rows, defs, state("za=kuhnya-banya"));
    const za = result.facets.find((view) => view.def.key === "za")!;
    expect(za.counts).toEqual({ "kuhnya-banya": 2, otoplenie: 1 });
  });

  it("сборът на страницата е като броя до стойността", () => {
    for (const option of defs[1].options) {
      const before = run(rows, defs, state("vid=laminat")).facets.find((view) => view.def.key === "marka")!.counts[option.v] ?? 0;
      expect(run(rows, defs, state(`vid=laminat&marka=${option.v}`)).total).toBe(before);
    }
  });
});

describe("групите за показване", () => {
  it("група под прага на покритието не се показва, освен ако е избрана", () => {
    // клас има 4 от 6 варианта (67%): при праг 70% групата е скрита
    const strict = defs.map((def) => (def.key === "klas" ? { ...def, min: 0.7 } : def));
    expect(run(rows, defs, emptyState()).facets.map((view) => view.def.key)).toContain("klas");
    expect(run(rows, strict, emptyState()).facets.map((view) => view.def.key)).not.toContain("klas");
    expect(run(rows, strict, state("klas=32")).facets.map((view) => view.def.key)).toContain("klas");
  });

  it("покритието се мери след избора на вид продукт и по варианти", () => {
    const result = run(rows, defs, state("vid=laminat,vinil"));
    const klas = result.facets.find((view) => view.def.key === "klas")!;
    // ламинат и винил: a1 (2 варианта, клас 32), a2 (1, клас 33), b3 (1, клас 32), c5 (1, без клас) → 4 от 5
    expect(klas.coverage).toBeCloseTo(0.8);
    expect(klas.def.options.map((option) => option.v)).toEqual(["32", "33"]);
    // само ламинат: остава една стойност, а група с една стойност не помага на избора
    expect(run(rows, defs, state("vid=laminat")).facets.map((view) => view.def.key)).not.toContain("klas");
  });

  it("постоянният филтър от пътя стеснява обхвата и не е в адреса", () => {
    const result = run(rows, defs, emptyState(), { fixed: { vid: ["laminat"] } });
    expect(result.total).toBe(3);
    expect(result.facets.find((view) => view.def.key === "marka")!.counts).toEqual({ alfa: 1, beta: 1, gama: 1 });
  });
});

describe("подредбата и страниците", () => {
  it("по цена: продуктите без цена са последни и при двете посоки", () => {
    expect(ids("podredi=asc&merka=area")).toEqual(["c5", "b3", "a1", "a2", "b4"]);
    expect(ids("podredi=desc").at(-1)).toBe("b4");
    expect(ids("podredi=desc")[0]).toBe("a1");
  });

  it("нови: по-големият номер от стария сайт е по-напред, без номер накрая", () => {
    expect(ids("podredi=novi").slice(0, 3)).toEqual(["a1", "b3", "a2"]);
  });

  it("страниците режат списъка, а излишната страница се връща към последната", () => {
    const result = run(rows, defs, state("stranitsa=9"), { pageSize: 2 });
    expect(result.pages).toBe(3);
    expect(result.page).toBe(3);
    expect(result.items).toHaveLength(1);
  });
});

describe("изход при 0 резултата", () => {
  it("казва кой филтър да се махне и колко продукта ще се появят", () => {
    const result = run(rows, defs, state("marka=gama&ton=light&do=100"));
    expect(result.total).toBe(0);
    // без марката остават a1 и b3 (светли, до 100 €/м²); без тона или без цената пак няма нищо, затова не се предлагат
    expect(result.recovery).toEqual([{ key: "marka", label: "Марка", total: 2 }]);
    expect(run(rows, defs, state("vid=parket&ton=dark")).recovery.map((item) => item.key)).toEqual(["vid", "ton"]);
  });
});

describe("адресът", () => {
  it("изборът се чете от адреса и се записва обратно в същия ред", () => {
    const query = "vid=laminat,vinil&marka=alfa&ton=light&ot=10&do=30.5&merka=area&bez=za&podredi=asc&stranitsa=2";
    expect(stateQuery(state(query))).toBe(query);
    expect(stateHref("/podove", emptyState())).toBe("/podove");
  });

  it("непознати и опасни стойности се пропускат", () => {
    const parsed = state("ton=light,,light&ot=abc&do=-5&podredi=xyz&stranitsa=0&hack=1");
    expect(parsed.sets).toEqual({ ton: ["light"] });
    expect(parsed.ot).toBeUndefined();
    expect(parsed.do).toBeUndefined();
    expect(parsed.podredi).toBe("rec");
    expect(parsed.stranitsa).toBe(1);
    // стойност, която я няма в данните, не филтрира
    expect(run(rows, defs, state("marka=nyama")).total).toBe(5);
  });

  it("смяната на стойност връща на първа страница; изчистването пази подредбата", () => {
    const start = state("marka=alfa&stranitsa=3&podredi=desc");
    expect(toggle(start, "marka", "beta").sets.marka).toEqual(["alfa", "beta"]);
    expect(toggle(start, "marka", "beta").stranitsa).toBe(1);
    expect(toggle(start, "marka", "alfa").sets.marka).toBeUndefined();
    expect(clearGroup(state("ot=5&do=9&marka=alfa"), "cena")).toMatchObject({ ot: undefined, do: undefined, sets: { marka: ["alfa"] } });
    expect(clearAll(start)).toMatchObject({ sets: {}, podredi: "desc" });
    expect(activeCount(state("marka=alfa,beta&ot=5&tarsi=x"))).toBe(4);
  });

  it("етикетите на избраните филтри", () => {
    expect(chips(state("marka=beta&ton=dark&do=30"), defs, "м²").map((chip) => chip.label)).toEqual(["Бета", "Тъмен", "Цена 0–30 €/м²"]);
  });

  it("кои параметри са на списъка (готовата страница се подава без Next)", () => {
    expect(onlyListingParams(["ton", "marka", "stranitsa", "podredi", "bez-info"])).toBe(true);
    expect(onlyListingParams(["ton", "utm_source"])).toBe(false);
    expect(onlyListingParams(["tsvyat"])).toBe(false);
  });
});

describe("картата", () => {
  it("води вариантът, който минава филтъра; първата страница носи само показаните варианти", () => {
    const many = row("m1", {}, Array.from({ length: 30 }, (_, index) => v(`m${index}`, index === 7 ? { pi: 1 } : {})));
    expect(pick(many, [], false)).toEqual({ lead: 7, swatches: [0, 1] });
    const trimmed = slim({ row: many, variants: many.x.map((_, index) => index) });
    expect(trimmed.row.x.map((variant) => variant.id)).toEqual(["m0", "m1", "m7"]);
    expect(trimmed.row.vc).toBe(30);
    expect(pick(trimmed.row, trimmed.variants)).toEqual({ lead: 2, swatches: [0, 1] });
  });
});
