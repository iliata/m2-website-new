import { describe, expect, it } from "vitest";
import { doorConfiguratorQuery, matchDoorProduct, normalizeDoorName } from "./catalog-match";

const ds = {
  manufacturer: "Barański",
  collections: [
    { id: "style", label: "Style", line: "Optimo" },
    { id: "glass", label: "Glass", line: "Optimo" },
    { id: "premium-glass", label: "Glass", line: "Premium" },
    { id: "premium-venice", label: "Venice", line: "Premium" },
    { id: "premium-solo", label: "Solo", line: "Premium" },
    { id: "linked", label: "Linked", line: "Optimo", catalogSeries: "vrata-drugo-ime" },
  ],
  params: {
    model: [
      { id: "style-a1", label: "Style A.1", group: "style" },
      { id: "style-b2", label: "Style B.2", group: "style" },
      { id: "glass-01", label: "Glass 01", group: "glass" },
      { id: "glass-02", label: "Glass 02", group: "glass" },
      { id: "premium-glass-01", label: "Glass 01", group: "premium-glass" },
      { id: "premium-glass-02", label: "Glass 02", group: "premium-glass" },
      { id: "premium-venice-a1", label: "Venice A.1", group: "premium-venice" },
      { id: "premium-venice-a2", label: "Venice A.2", group: "premium-venice" },
      { id: "premium-solo-a1", label: "Solo A.1", group: "premium-solo" },
      { id: "linked-a1", label: "Linked A.1", group: "linked" },
      { id: "linked-a2", label: "Linked A.2", group: "linked" },
    ],
  },
} as unknown as Parameters<typeof matchDoorProduct>[0];

describe("връзката каталог → конфигуратор на врати", () => {
  it("нормализира регистър, диакритика, интервали, точки и другите изписвания", () => {
    expect(normalizeDoorName("Barański")).toBe("baranski");
    expect(normalizeDoorName(" A.1 ")).toBe("a1");
    expect(normalizeDoorName("STYL")).toBe(normalizeDoorName("Style"));
    expect(normalizeDoorName("Wenecja")).toBe(normalizeDoorName("VENICE"));
  });

  it("колекция с няколко модела: отваря само колекцията", () => {
    const m = matchDoorProduct(ds, { slug: "vrata-styl", name: "Врата Styl", brand: "Baranski Optimo", collection: "Styl" });
    expect(m).toMatchObject({ kind: "collection", collectionId: "style" });
    expect(doorConfiguratorQuery(m)).toBe("kol=style");
  });

  it("линията различава колекции с едно и също име", () => {
    expect(matchDoorProduct(ds, { slug: "a", name: "Врата Glass", brand: "Baranski Premium", collection: "Glass" })).toMatchObject({ collectionId: "premium-glass" });
    expect(matchDoorProduct(ds, { slug: "b", name: "Врата Glass", brand: "Baranski Optimo", collection: "Glass" })).toMatchObject({ collectionId: "glass" });
  });

  it("моделът се избира само когато е сигурен", () => {
    const solo = matchDoorProduct(ds, { slug: "s", name: "Врата Solo", brand: "Baranski Premium", collection: "Solo" });
    expect(solo).toMatchObject({ kind: "model", modelId: "premium-solo-a1" });
    expect(doorConfiguratorQuery(solo)).toBe("m=premium-solo-a1");
    expect(matchDoorProduct(ds, { slug: "v", name: "Врата Wenecja A.2", brand: "Baranski Premium", collection: "Wenecja" })).toMatchObject({ kind: "model", modelId: "premium-venice-a2" });
    // код, който не е на тази колекция, не избира нищо
    expect(matchDoorProduct(ds, { slug: "v", name: "Врата Wenecja C.9", brand: "Baranski Premium", collection: "Wenecja" })).toMatchObject({ kind: "collection" });
  });

  it("изричната връзка в данните печели", () => {
    expect(matchDoorProduct(ds, { slug: "vrata-drugo-ime", name: "Нещо", brand: null, collection: null })).toMatchObject({ kind: "collection", collectionId: "linked" });
  });

  it("без сигурно съвпадение няма бутон", () => {
    expect(matchDoorProduct(ds, { slug: "k", name: "Каса", brand: "Baranski Optimo", collection: null })).toMatchObject({ kind: "none", review: true });
    expect(matchDoorProduct(ds, { slug: "x", name: "Врата Нова", brand: "Baranski Optimo", collection: "Nova" })).toMatchObject({ kind: "none", review: true });
    expect(matchDoorProduct(ds, { slug: "d", name: "Врата Deco", brand: "DRE", collection: "Style" })).toMatchObject({ kind: "none", review: false });
    expect(doorConfiguratorQuery(matchDoorProduct(ds, { slug: "d", name: "Врата", brand: "DRE", collection: "Style" }))).toBeNull();
  });
});
