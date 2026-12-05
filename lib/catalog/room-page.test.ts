import { describe, expect, it } from "vitest";
import { roomProducts } from "./room-page";
import type { Characteristics, Series } from "./types";

const fact = <T,>(value: T) => ({ value, source: "table" as const, confident: true });
const s = (id: string, sectionId: Series["sectionId"], more: Partial<Series> = {}, rooms?: Series["roomsByType"]): Series =>
  ({ id, name: id, slug: id, sectionId, categoryId: id, characteristics: {} as Characteristics, variants: [], priceFrom: null, roomsByType: rooms, ...more }) as unknown as Series;

describe("roomProducts: страницата на стаята", () => {
  const marked = s("m", "floors", { characteristics: { rooms: fact(["kuhnya"]) } as unknown as Characteristics });
  const type = s("t", "floors", {}, ["kuhnya"]);
  const tile = s("tile", "bath", {}, ["kuhnya", "banya"]);
  const other = s("x", "floors", {}, ["hol"]);

  it("отбелязаните са първи; другите стаи и групите без продукти отпадат", () => {
    const chain = (x: Series) => (x.id === "tile" ? ["plochki-granitogres-i-fayans"] : []);
    const out = roomProducts([type, other, tile, marked], "kuhnya", ["floors", "tiles", "walls"], chain, () => 8);
    expect(out.map((g) => g.id)).toEqual(["floors", "tiles"]);
    expect(out[0].items.map((x) => [x.series.id, x.tier])).toEqual([["m", "marked"], ["t", "type"]]);
    expect(out[0].total).toBe(2);
  });

  it("ограничението важи за показаните, броят — за всички", () => {
    const out = roomProducts([type, marked], "kuhnya", ["floors"], () => [], () => 1);
    expect(out[0].items).toHaveLength(1);
    expect(out[0].total).toBe(2);
  });
});
