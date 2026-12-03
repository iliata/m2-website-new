import { describe, expect, it } from "vitest";
import { slugify } from "./slug";

describe("slugify (обтекаема транслитерация → адрес)", () => {
  it("превежда кирилица на латиница", () => {
    expect(slugify("Ламинат")).toBe("laminat");
    expect(slugify("Подове")).toBe("podove");
  });
  it("щ → sht, ъ → a, ия в края → ia", () => {
    expect(slugify("Щори")).toBe("shtori");
    expect(slugify("Ъгъл")).toBe("agal");
    expect(slugify("Колекция")).toBe("kolektsia");
  });
  it("маха знаци и слива тирета", () => {
    expect(slugify("Skema® Prestige  Gold — Hydro")).toBe("skema-prestige-gold-hydro");
    expect(slugify("  Баня & Кухня ")).toBe("banya-i-kuhnya");
  });
});
