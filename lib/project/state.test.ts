import { describe, expect, it } from "vitest";
import { decodeShare, encodeShare, groupByRoom, inquiryProducts, MAX_PROJECT_ITEMS, normalizeItems, putItem, removeItem, shareHref, type ProjectItem } from "./state";

const item = (n: number, extra: Partial<ProjectItem> = {}): ProjectItem => ({ variantId: `item-${n}`, name: `Тест продукт ${n}`, code: `TEST-${n}`, href: `/podove/test-${n}`, ...extra });

describe("добавяне, местене и махане", () => {
  it("нов продукт влиза най-отгоре в избраната стая", () => {
    const a = putItem([], item(1), "hol");
    const b = putItem(a.items, item(2), "kuhnya");
    expect([a.change, b.change]).toEqual(["added", "added"]);
    expect(b.items.map((x) => [x.variantId, x.room])).toEqual([["item-2", "kuhnya"], ["item-1", "hol"]]);
  });

  it("вече добавен продукт се мести в другата стая, не се добавя втори път", () => {
    const start = putItem(putItem([], item(1), "hol").items, item(2), "hol").items;
    const moved = putItem(start, item(1), "spalnya");
    expect(moved.change).toBe("moved");
    expect(moved.items.map((x) => [x.variantId, x.room])).toEqual([["item-2", "hol"], ["item-1", "spalnya"]]);
    // същата стая: нищо не се променя
    expect(putItem(moved.items, item(1), "spalnya")).toEqual({ items: moved.items, change: "same" });
  });

  it("без стая продуктът няма поле room, а местенето към „без стая“ го маха", () => {
    const a = putItem([], item(1), undefined);
    expect("room" in a.items[0]).toBe(false);
    const b = putItem(putItem([], item(1), "hol").items, item(1), undefined);
    expect([b.change, "room" in b.items[0]]).toEqual(["moved", false]);
  });

  it("пълен проект не приема нов продукт, но местенето работи", () => {
    const full = Array.from({ length: MAX_PROJECT_ITEMS }, (_, i) => item(i + 1, { room: "hol" }));
    expect(putItem(full, item(999), "hol")).toEqual({ items: full, change: "full" });
    expect(putItem(full, item(1), "kuhnya").change).toBe("moved");
  });

  it("махането оставя останалите на място", () => {
    const list = [item(1, { room: "hol" }), item(2, { room: "kuhnya" }), item(3)];
    expect(removeItem(list, "item-2").map((x) => x.variantId)).toEqual(["item-1", "item-3"]);
    expect(removeItem(list, "няма-такъв")).toHaveLength(3);
  });
});

describe("групиране по стаи", () => {
  it("стаите са в реда на сайта, празните ги няма, „без стая“ е последна", () => {
    const list = [item(1), item(2, { room: "kuhnya" }), item(3, { room: "spalnya" }), item(4, { room: "kuhnya" })];
    expect(groupByRoom(list).map((g) => [g.room, g.items.map((x) => x.variantId)])).toEqual([
      ["spalnya", ["item-3"]],
      ["kuhnya", ["item-2", "item-4"]],
      [null, ["item-1"]],
    ]);
    expect(groupByRoom([])).toEqual([]);
  });

  it("непозната стая отива в „без стая“", () => {
    expect(groupByRoom([{ room: "mazе" }, { room: "hol" }]).map((g) => g.room)).toEqual(["hol", null]);
  });
});

describe("запазеното в браузъра", () => {
  it("старите записи на „Моята стая“ се четат: без стая, без код, цената се маха", () => {
    const old = [{ variantId: "item-7", name: "Стар", colorName: "Дъб", href: "/podove/star", image: "/img/a.webp", price: "24,90 € / м²" }];
    expect(normalizeItems(old)).toEqual([{ variantId: "item-7", name: "Стар", colorName: "Дъб", href: "/podove/star", image: "/img/a.webp" }]);
  });

  it("повредени и чужди данни се махат", () => {
    const raw = [
      null,
      "текст",
      { variantId: "item-1", name: "Добър", href: "/podove/a", room: "hol", quantity: 12, price: "9" },
      { variantId: "item-1", name: "Повторен", href: "/podove/a" },
      { variantId: "<script>", name: "Лош id", href: "/x" },
      { variantId: "item-2", name: "Чужд адрес", href: "https://primer.test/x" },
      { variantId: "item-3", name: "Двойна черта", href: "//primer.test" },
      { variantId: "item-4", name: "Непозната стая", href: "/podove/b", room: "garazh" },
    ];
    expect(normalizeItems(raw)).toEqual([
      { variantId: "item-1", name: "Добър", href: "/podove/a", room: "hol" },
      { variantId: "item-4", name: "Непозната стая", href: "/podove/b" },
    ]);
    for (const bad of [undefined, null, {}, "x", 5]) expect(normalizeItems(bad)).toEqual([]);
  });

  it("над тавана записите се режат", () => {
    expect(normalizeItems(Array.from({ length: 200 }, (_, i) => item(i + 1)))).toHaveLength(MAX_PROJECT_ITEMS);
  });
});

describe("връзка за споделяне", () => {
  const list = [item(1, { room: "hol" }), item(2, { room: "kuhnya" }), item(3, { room: "hol" }), item(4)];

  it("носи само стаите и id на вариантите, по стаи", () => {
    const text = encodeShare(list);
    expect(text).toBe("hol.item-1.item-3~kuhnya.item-2~x.item-4");
    expect(text).toMatch(/^[A-Za-z0-9._~-]+$/);
    // нищо от името, кода, адреса и снимката
    for (const leaked of ["Тест", "TEST", "podove", "%"]) expect(text).not.toContain(leaked);
    expect(shareHref(list)).toBe(`/moyata-staya?spisak=${text}`);
    expect(shareHref(list, "/moyata-staya/pechat")).toBe(`/moyata-staya/pechat?spisak=${text}`);
  });

  it("връзката възстановява същия списък: същите продукти в същите стаи", () => {
    expect(decodeShare(encodeShare(list))).toEqual([
      { variantId: "item-1", room: "hol" },
      { variantId: "item-3", room: "hol" },
      { variantId: "item-2", room: "kuhnya" },
      { variantId: "item-4", room: null },
    ]);
    expect(encodeShare(decodeShare(encodeShare(list)).map((r) => ({ variantId: r.variantId, room: r.room ?? undefined })))).toBe(encodeShare(list));
  });

  it("пипната връзка не чупи нищо: лошите части се махат", () => {
    expect(decodeShare("hol.item-1.<b>.item-1~garazh.item-2~.item-3~~kuhnya")).toEqual([
      { variantId: "item-1", room: "hol" },
      { variantId: "item-2", room: null },
      { variantId: "item-3", room: null },
    ]);
    for (const bad of [undefined, null, 5, "", "hol", "a".repeat(7000)]) expect(decodeShare(bad)).toEqual([]);
    expect(decodeShare(`hol.${Array.from({ length: 300 }, (_, i) => `item-${i}`).join(".")}`)).toHaveLength(MAX_PROJECT_ITEMS);
  });

  it("празен проект дава празна връзка", () => {
    expect(encodeShare([])).toBe("");
  });
});

describe("редовете за едно запитване", () => {
  it("всеки продукт носи id, кода и стаята си; без цена и количество", () => {
    const rows = inquiryProducts([item(1, { room: "kuhnya", colorName: "Дъб" }), item(2, { room: "hol" }), item(3), { variantId: "item-4", name: "Без код", href: "/x", room: "hol" }]);
    expect(rows).toEqual([
      { name: "Тест продукт 2", variantId: "item-2", code: "TEST-2", href: "/podove/test-2", room: "hol" },
      { name: "Без код", variantId: "item-4", href: "/x", room: "hol" },
      { name: "Тест продукт 1, Дъб", variantId: "item-1", code: "TEST-1", href: "/podove/test-1", room: "kuhnya" },
      { name: "Тест продукт 3", variantId: "item-3", code: "TEST-3", href: "/podove/test-3" },
    ]);
    for (const row of rows) for (const key of Object.keys(row)) expect(["name", "variantId", "code", "href", "room"]).toContain(key);
  });
});
