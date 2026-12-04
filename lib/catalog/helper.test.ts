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

  it("„Почти подходящи“ се показват винаги, и при 6+ сигурни (преглед В4)", () => {
    const sure = Array.from({ length: 7 }, (_, i) => s(`sure${i}`, { ...rooms("hol"), ...dur("family") }));
    const r = helperResults([...sure, s("maybe", rooms("hol"))], { room: "hol", needs: ["kids"] });
    expect(r.matches).toHaveLength(7);
    expect(r.almost.map((m) => m.series.id)).toEqual(["maybe"]);
  });

  it("2+ неизвестни или нищо сигурно → най-отдолу, с „без пълна информация“, не изчезват (преглед В4)", () => {
    const all = [
      s("one", rooms("hol")), // не знаем издръжливостта
      s("none", {}), // не знаем нито стаята, нито издръжливостта
    ];
    const r = helperResults(all, { room: "hol", needs: ["kids"], tone: "dark" });
    // „one“: не знаем издръжливостта и цвета (2); „none“: стаята, издръжливостта и цвета (3)
    expect(r.almost.map((m) => [m.series.id, m.partial])).toEqual([
      ["one", true],
      ["none", true],
    ]);
    const r1 = helperResults(all, { room: "hol", needs: ["kids"] });
    expect(r1.almost.map((m) => [m.series.id, m.partial])).toEqual([
      ["one", false],
      ["none", true],
    ]);
  });

  it("тонът се проверява по сигурния тон на вариантите", () => {
    const all = [s("dark", rooms("hol"), "dark"), s("light", rooms("hol"), "light")];
    expect(helperResults(all, { room: "hol", needs: [], tone: "dark" }).matches.map((m) => m.series.id)).toEqual(["dark"]);
  });
});
