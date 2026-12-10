import { describe, expect, it } from "vitest";
import { cardPrice, cardVariant, facetScope, PAGE_SIZE, parseQuery, queryHref, runQuery } from "./query";
import type { Series, Tone, Variant } from "./types";

const v = (id: string, over: Partial<Variant> = {}): Variant => ({
  id,
  slug: id,
  code: id,
  name: id,
  colorName: null,
  format: {},
  formatLabel: null,
  images: [`https://m2-bg.com/img/${id}.webp`],
  price: { amount: 20, currency: "EUR", unit: "м²" },
  oldPrice: null,
  secondaryPrice: null,
  isPromo: false,
  availability: "unknown",
  visualizer: { textureUrl: null, textureSizeMm: null, layingPattern: null, gloss: null, cutoutUrl: null },
  ...over,
});
const tone = (t: Tone, confident = true) => ({ value: t, source: "photo" as const, confident });
const s = (id: string, over: Partial<Series> = {}): Series => ({
  id,
  slug: id,
  name: id,
  brand: "Egger",
  collection: null,
  sectionId: "floors",
  categoryId: "c-lam",
  description: "",
  characteristics: {},
  attributes: {},
  variants: [v(`${id}-1`)],
  priceFrom: { amount: 20, currency: "EUR", unit: "м²" },
  groupingConfident: true,
  ...over,
});
const cat = () => ["laminat"];

describe("parseQuery / queryHref", () => {
  it("чете адреса и пази само позволените стойности", () => {
    const q = parseQuery({ za: "otoplenie,xxx", ton: "dark", podredi: "asc", stranitsa: "3", pomeshtenie: "nope" });
    expect(q.za).toEqual(["otoplenie"]);
    expect(q.ton).toBe("dark");
    expect(q.pomeshtenie).toBeUndefined();
    expect(q.stranitsa).toBe(3);
    expect(queryHref("/podove", q, { ton: undefined })).toBe("/podove?za=otoplenie&podredi=asc");
  });
});

describe("runQuery", () => {
  it("показва само сигурните; неизвестните се броят отделно и се показват при bez-info", () => {
    const heat = (value: boolean | undefined) => (value === undefined ? {} : { underfloorHeating: { value, source: "table" as const, confident: true } });
    const all = [s("yes", { characteristics: heat(true) }), s("no", { characteristics: heat(false) }), s("unk")];
    const q = parseQuery({ za: "otoplenie" });
    const r = runQuery(all, q, cat);
    expect(r.items.map((x) => x.id)).toEqual(["yes"]);
    expect(r.unknown).toEqual([{ key: "otoplenie", count: 1 }]);
    const shown = runQuery(all, { ...q, bezInfo: "otoplenie" }, cat);
    expect(shown.items.map((x) => x.id)).toEqual(["yes", "unk"]);
    expect(shown.shownUnknown.has("unk")).toBe(true);
    expect(shown.unknown).toEqual([]);
  });

  it("2+ неизвестни филтъра: не изчезват — броят се и се показват най-отдолу (преглед В4)", () => {
    const heat = { underfloorHeating: { value: true, source: "table" as const, confident: true } };
    const all = [
      s("sure", { characteristics: heat, variants: [v("a", { tone: tone("light") })] }),
      s("one", { characteristics: heat }), // не знаем само тона
      s("two"), // не знаем нито отоплението, нито тона
      s("two-b"),
    ];
    const q = parseQuery({ za: "otoplenie", ton: "light" });
    const r = runQuery(all, q, cat);
    expect(r.items.map((x) => x.id)).toEqual(["sure"]);
    expect(r.unknown).toEqual([{ key: "ton", count: 1 }]);
    expect(r.partialCount).toBe(2);

    expect(parseQuery({ "bez-info": "vse" }).bezInfo).toBe("vse");
    const shown = runQuery(all, { ...q, bezInfo: "vse" }, cat);
    expect(shown.items.map((x) => x.id)).toEqual(["sure", "two", "two-b"]);
    expect([...shown.shownPartial]).toEqual(["two", "two-b"]);
    expect(shown.partialCount).toBe(0);
    // бележката за един неизвестен филтър остава
    expect(shown.unknown).toEqual([{ key: "ton", count: 1 }]);
  });

  it("цвят: да, ако има вариант със сигурен тон; не знаем, ако някой вариант е без сигурен тон", () => {
    const all = [
      s("dark", { variants: [v("a", { tone: tone("dark") })] }),
      s("light", { variants: [v("b", { tone: tone("light") })] }),
      s("maybe", { variants: [v("c", { tone: tone("dark", false) })] }),
    ];
    const r = runQuery(all, parseQuery({ ton: "dark" }), cat);
    expect(r.items.map((x) => x.id)).toEqual(["dark"]);
    expect(r.unknown).toEqual([{ key: "ton", count: 1 }]);
  });

  it("„Препоръчани“: пълните (снимка + цена) първо, после с повече цветове; наличността не участва (решение 41)", () => {
    const all = [
      s("no-photo", { variants: [v("x", { images: [] })] }),
      s("few", { variants: [v("f1")] }),
      s("stock", { variants: [v("s1", { availability: "in_stock" })] }),
      s("many", { variants: [v("m1"), v("m2"), v("m3")] }),
    ];
    expect(runQuery(all, parseQuery({}), cat).items.map((x) => x.id)).toEqual(["many", "few", "stock", "no-photo"]);
  });

  it("по цена; „цена при запитване“ е накрая", () => {
    const p = (amount: number) => ({ amount, currency: "EUR" as const, unit: "м²" });
    const all = [s("b", { priceFrom: p(30) }), s("none", { priceFrom: null }), s("a", { priceFrom: p(10) })];
    expect(runQuery(all, parseQuery({ podredi: "asc" }), cat).items.map((x) => x.id)).toEqual(["a", "b", "none"]);
    expect(runQuery(all, parseQuery({ podredi: "desc" }), cat).items.map((x) => x.id)).toEqual(["b", "a", "none"]);
  });

  it("страници по 24: страница 2 показва първите 48", () => {
    const all = Array.from({ length: 60 }, (_, i) => s(`s${String(i).padStart(2, "0")}`));
    const r = runQuery(all, parseQuery({ stranitsa: "2" }), cat);
    expect(r.items).toHaveLength(PAGE_SIZE * 2);
    expect(r.hasMore).toBe(true);
    expect(r.total).toBe(60);
  });

  it("марка, колекция и търсене", () => {
    const all = [s("a", { brand: "Egger", collection: "Vera", name: "Врата Vera Aventura" }), s("b", { brand: "Kronotex" })];
    expect(runQuery(all, parseQuery({ marka: "kronotex" }), cat).items.map((x) => x.id)).toEqual(["b"]);
    expect(runQuery(all, parseQuery({ kolektsiya: "vera" }), cat).items.map((x) => x.id)).toEqual(["a"]);
    expect(runQuery(all, parseQuery({ tarsi: "aventura" }), cat).items.map((x) => x.id)).toEqual(["a"]);
  });

  it("баня: покритие по нормализираната група (преглед В1)", () => {
    const all = [
      s("chrome", { sectionId: "bath", attributes: { Покритие: "хром" } }),
      s("black", { sectionId: "bath", attributes: { Покритие: "Phantom Black" } }),
      s("none", { sectionId: "bath" }),
    ];
    const q = parseQuery({ pokritie: "cherno" });
    expect(q.pokritie).toBe("cherno");
    expect(runQuery(all, q, cat).items.map((x) => x.id)).toEqual(["black"]);
    expect(parseQuery({ pokritie: "nope" }).pokritie).toBeUndefined();
    expect(queryHref("/banya", q)).toBe("/banya?pokritie=cherno");
  });

  it("броят до филтъра се смята върху избраното с другите филтри, без самия него", () => {
    const bath = (id: string, cats: string[], finish: string) => ({ ser: s(id, { sectionId: "bath", attributes: { Покритие: finish } }), cats });
    const rows = [bath("mix-black", ["smesiteli"], "черен мат"), bath("mix-chrome", ["smesiteli"], "хром"), bath("wc-black", ["toaletni"], "черен")];
    const all = rows.map((r) => r.ser);
    const of = (x: Series) => rows.find((r) => r.ser === x)!.cats;
    const q = parseQuery({ vid: "smesiteli", pokritie: "cherno" });
    expect(facetScope(all, q, of, "pokritie").map((x) => x.id)).toEqual(["mix-black", "mix-chrome"]);
    expect(facetScope(all, q, of, "vid").map((x) => x.id)).toEqual(["mix-black", "wc-black"]);
  });

  it("баня: вид плочка по размера; без размер → „не знаем“, не изчезва", () => {
    const tile = (id: string, format: Variant["format"]) => s(id, { sectionId: "bath", variants: [v(`${id}-1`, { format })] });
    const all = [tile("sq", { widthMm: 600, lengthMm: 600 }), tile("long", { widthMm: 200, lengthMm: 1200 }), tile("nosize", {})];
    const q = parseQuery({ forma: "daska" });
    const r = runQuery(all, q, cat);
    expect(r.items.map((x) => x.id)).toEqual(["long"]);
    expect(r.unknown).toEqual([{ key: "forma", count: 1 }]);
    expect(queryHref("/banya/plochki", q)).toBe("/banya/plochki?forma=daska");
  });
});

describe("карта", () => {
  it("снимката е на варианта с избрания тон", () => {
    const x = s("x", { variants: [v("a", { tone: tone("light") }), v("b", { tone: tone("dark") })] });
    expect(cardVariant(x, "dark").id).toBe("b");
    expect(cardVariant(x).id).toBe("a");
  });
  it("„от“ само при различни цени", () => {
    const x = s("x", { variants: [v("a"), v("b", { price: { amount: 25, currency: "EUR", unit: "м²" } })] });
    expect(cardPrice(x)).toBe("от 20,00 €/м² с ДДС");
    expect(cardPrice(s("y"))).toBe("20,00 €/м² с ДДС");
    expect(cardPrice(s("z", { priceFrom: null }))).toBeNull();
  });
});

describe("variantName (преглед Д3)", () => {
  it("не повтаря името: „Врата Galeria ALU Galeria ALU“ → „Врата Galeria ALU“", async () => {
    const { variantName } = await import("./query");
    expect(variantName(s("Врата Galeria ALU", { name: "Врата Galeria ALU" }), v("a", { colorName: "Galeria ALU" }))).toBe("Врата Galeria ALU");
    expect(variantName(s("x", { name: "Врата Galeria ALU" }), v("b", { colorName: "CPL" }))).toBe("Врата Galeria ALU CPL");
    expect(variantName(s("x", { name: "Kährs" }), v("c", { colorName: "Saxon" }), " · ")).toBe("Kährs · Saxon");
    expect(variantName(s("x", { name: "Kährs" }), v("d"))).toBe("Kährs");
  });
});
