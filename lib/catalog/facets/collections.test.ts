import { describe, expect, it } from "vitest";
import { collectionView, countCollections, defaultShow, groupsApply } from "./collections";
import { matchCollections, type SearchCollection } from "./search";
import type { IndexRow } from "./types";

const row = (id: string, extra: Partial<IndexRow> = {}, variants = 1, price?: number): IndexRow => ({
  id, n: `Продукт ${id}`, t: "Смесител", h: `/banya/sanitaren-fayans/smesiteli/${id}`, l: "gallery", f: { vid: ["smesiteli"] },
  x: Array.from({ length: variants }, (_, i) => ({ id: `${id}-${i}`, code: `${id}-${i}`, ld: 0, im: `/img/${id}-${i}.jpg`, ...(price ? { p: [price + i, "бр."] as [number, string] } : {}) })),
  ...extra,
} as IndexRow);
const item = (r: IndexRow, variants = r.x.map((_, i) => i)) => ({ row: r, variants });
const options = { base: "/banya/sanitaren-fayans/smesiteli", labels: { "grohe-essence": "Grohe Essence" }, minModels: 2, fixed: { vid: ["smesiteli"] }, other: "Други" };

describe("изгледът по колекции", () => {
  const a = row("a", { g: "grohe-essence", b: "Grohe" }, 1, 200);
  const b = row("b", { g: "grohe-essence", b: "Grohe" }, 1, 150);
  const c = row("c", { g: "grohe-essence", b: "Grohe" }, 1);
  const lone = row("lone", { g: "grohe-allure", b: "Grohe" }, 1, 90);
  const floor = row("floor", { b: "Berry Alloc", vl: undefined }, 4, 30);
  const plain = row("plain", {}, 1, 10);
  const rows = [a, b, c, lone, floor, plain];

  it("групира моделите с един ключ в една карта и брои подходящите от всички", () => {
    const view = collectionView(rows, [item(a), item(b), item(lone), item(floor, [0, 2]), item(plain)], options);
    const cards = view.groups.flatMap((group) => group.entries).flatMap((entry) => (entry.col ? [entry.col] : []));
    const essence = cards.find((card) => card.key === "grohe-essence")!;
    expect(essence).toMatchObject({ name: "Grohe Essence", total: 3, matched: 2, href: "/banya/sanitaren-fayans/smesiteli/kolektsiya/grohe-essence", price: [150, "бр."] });
    expect(essence.preview.length).toBe(2);
    // серия с няколко варианта е колекция сама: води към своята страница и казва „2 от 4“
    expect(cards.find((card) => card.key === "floor")).toMatchObject({ total: 4, matched: 2, href: floor.h, noun: "decor", price: [30, "бр."] });
    expect(view.collections).toBe(2);
    expect(view.singles).toBe(2);
  });

  it("колекция с един модел в обхвата остава обикновена карта на продукт", () => {
    const view = collectionView(rows, [item(lone)], options);
    expect(view.groups[0].entries[0].item?.row.id).toBe("lone");
  });

  it("при „Препоръчани“ подрежда по производител, продуктите без производител са последни", () => {
    const view = collectionView(rows, rows.map((r) => item(r)), options);
    expect(view.groups.map((group) => group.title)).toEqual(["Berry Alloc", "Grohe", "Други"]);
    // в производителя първо колекциите, после отделните продукти
    expect(view.groups[1].entries.map((entry) => entry.col?.key ?? entry.item?.row.id)).toEqual(["grohe-essence", "lone"]);
  });

  it("по цена подрежда колекциите по най-ниската им цена, без цена накрая", () => {
    const noPrice = row("np", { g: "x", b: "Grohe" });
    const view = collectionView([...rows, noPrice], [item(a), item(b), item(plain), item(noPrice), item(floor)], { ...options, sort: "asc" });
    expect(view.groups).toHaveLength(1);
    expect(view.groups[0].entries.map((entry) => entry.col?.key ?? entry.item?.row.id)).toEqual(["plain", "floor", "grohe-essence", "np"]);
  });

  it("страницира по карти, не по продукти", () => {
    const view = collectionView(rows, rows.map((r) => item(r)), { ...options, pageSize: 2, page: 2 });
    expect(view.pages).toBe(2);
    expect(view.page).toBe(2);
    expect(view.groups.flatMap((group) => group.entries)).toHaveLength(2);
  });

  it("брои колекциите в обхвата и избира подразбиращия се изглед", () => {
    const stats = countCollections(rows, 2, { vid: ["smesiteli"] });
    expect(stats).toEqual({ groups: 1, series: 1, inCollections: 7, products: 9 });
    expect(defaultShow(stats)).toBe("produkti");
    expect(defaultShow({ groups: 3, series: 0, inCollections: 30, products: 40 })).toBe("kolektsii");
    expect(defaultShow({ groups: 3, series: 0, inCollections: 6, products: 100 })).toBe("produkti");
    expect(defaultShow({ groups: 1, series: 0, inCollections: 5, products: 5 })).toBeNull();
    expect(groupsApply(["cat-1", "cat-1"])).toBe(true);
    expect(groupsApply(["cat-1", "cat-2"])).toBe(false);
  });
});

describe("колекциите в търсенето", () => {
  const cols: SearchCollection[] = [
    { l: "Grohe Essence", b: "Grohe", c: "Смесители", h: "/a", n: 168 },
    { l: "Grohe Essence", b: "Grohe", c: "Умивалници", h: "/b", n: 6 },
    { l: "Врата Trend", b: "Baranski Optimo", m: "Trend", c: "Интериорни врати", h: "/c", n: 9 },
    { l: "Berry Alloc Zenn 30", b: "Berry Alloc", c: "LVT", h: "/d", n: 24 },
    { l: "Berry Alloc Trendline", b: "Berry Alloc", c: "Ламинат", h: "/e", n: 6 },
  ];
  const found = (query: string) => matchCollections(cols, query).map((col) => col.h);

  it("намира колекцията по име на латиница и на кирилица", () => {
    expect(found("trend")).toEqual(["/c"]);
    expect(found("тренд")).toEqual(["/c"]);
    expect(found("zenn")).toEqual(["/d"]);
    expect(found("зен")).toEqual(["/d"]);
  });

  it("една колекция в няколко категории: всички, по брой модели", () => {
    expect(found("grohe essence")).toEqual(["/a", "/b"]);
    expect(found("смесител essence черен")).toEqual(["/a", "/b"]);
  });

  it("само производител или обща дума не е име на колекция", () => {
    expect(found("grohe")).toEqual([]);
    expect(found("ламинат")).toEqual([]);
  });
});
