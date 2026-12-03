import { describe, expect, it } from "vitest";
import { helperResults } from "./helper";
import type { Characteristics, Series } from "./types";

const s = (id: string, c: Characteristics, tone?: "dark" | "light"): Series => ({
  id,
  slug: id,
  name: id,
  brand: null,
  collection: null,
  sectionId: "floors",
  categoryId: "c",
  description: "",
  characteristics: c,
  attributes: {},
  variants: [
    {
      id: `${id}-v`,
      slug: `${id}-v`,
      code: id,
      name: id,
      colorName: null,
      format: {},
      formatLabel: null,
      images: ["x"],
      price: { amount: 10, currency: "EUR" },
      oldPrice: null,
      secondaryPrice: null,
      isPromo: false,
      availability: "unknown",
      visualizer: { textureUrl: null, textureSizeMm: null, layingPattern: null, gloss: null, cutoutUrl: null },
      ...(tone ? { tone: { value: tone, source: "photo" as const, confident: true } } : {}),
    },
  ],
  priceFrom: { amount: 10, currency: "EUR" },
  groupingConfident: true,
});
const rooms = (...r: ("hol" | "kuhnya" | "banya")[]) => ({ rooms: { value: r, source: "derived" as const, confident: true } });
const dur = (value: "home" | "family") => ({ durability: { value, source: "table" as const, confident: true, note: "клас 32" } });

describe("helperResults (решение 12, Фаза 3)", () => {
  it("любимци → само „за дом с деца“ или по-висока издръжливост; „защо“ е на човешки език", () => {
    const all = [s("good", { ...rooms("hol"), ...dur("family") }), s("weak", { ...rooms("hol"), ...dur("home") })];
    const r = helperResults(all, { room: "hol", needs: ["pets"] });
    expect(r.matches.map((m) => m.series.id)).toEqual(["good"]);
    expect(r.matches[0].why).toBe("За хол · За дом с деца и домашни любимци");
  });

  it("неизвестното не е „да“: под 6 резултата → „Почти подходящи“ с това, което не знаем", () => {
    const all = [s("sure", { ...rooms("hol"), ...dur("family") }), s("maybe", { ...rooms("hol") }), s("no-room", { ...rooms("kuhnya"), ...dur("family") })];
    const r = helperResults(all, { room: "hol", needs: ["kids"] });
    expect(r.matches.map((m) => m.series.id)).toEqual(["sure"]);
    expect(r.almost.map((m) => [m.series.id, m.unknown])).toEqual([["maybe", ["колко е издръжлив"]]]);
  });

  it("тонът се проверява по сигурния тон на вариантите", () => {
    const all = [s("dark", rooms("hol"), "dark"), s("light", rooms("hol"), "light")];
    expect(helperResults(all, { room: "hol", needs: [], tone: "dark" }).matches.map((m) => m.series.id)).toEqual(["dark"]);
  });
});
