import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { segments } from "@/content/segments";
import type { Category, Series } from "./types";
import { plainText, segmentCounts, segmentEvidence, segmentRules, segmentsOf, suitabilityClauses, tagSegments } from "./segments";

type Probe = Pick<Series, "sectionId" | "productType" | "characteristics" | "description">;
const probe = (p: Partial<Probe>): Probe => ({ sectionId: "floors", characteristics: {}, description: "", ...p }) as Probe;

describe("видовете обекти (data/segment-rules.json)", () => {
  it("взима само изразите „подходящ за …“ до края на изречението и пропуска отрицанието", () => {
    const text = plainText("<p>Подходящ за офиси и хотели. Не е подходящ за болници; сектор: училища</p>");
    expect(suitabilityClauses(text)).toEqual(["за офиси и хотели", ": училища"]);
  });

  it("дума извън израза за предназначение не дава вид обект", () => {
    expect(segmentsOf(probe({ description: "Колекцията е вдъхновена от старите хотели в Париж." }), [])).not.toContain("hoteli");
    expect(segmentsOf(probe({ description: "Подходяща за хотели и ресторанти." }), [])).toContain("hoteli");
  });

  it("клас за търговски обекти дава офис и магазин, но само при сигурен клас", () => {
    const sure = probe({ characteristics: { durability: { value: "commercial", source: "table", confident: true } } } as Partial<Probe>);
    const unsure = probe({ characteristics: { durability: { value: "commercial", source: "text", confident: false } } } as Partial<Probe>);
    expect(segmentsOf(sure, [])).toEqual(expect.arrayContaining(["ofis", "magazini"]));
    expect(segmentsOf(unsure, [])).toEqual([]);
  });

  it("леко индустриален клас и спортната категория", () => {
    expect(segmentsOf(probe({ description: "Клас (леко индустриални): 42" }), [])).toContain("industria");
    expect(segmentsOf(probe({}), ["sportni-nastilki"])).toContain("sport");
  });

  it("продукт без доказателство, извън разделите или от изключен вид няма вид обект", () => {
    expect(segmentsOf(probe({ description: "Красив дъбов под." }), [])).toEqual([]);
    expect(segmentsOf(probe({ sectionId: "pro" as Series["sectionId"], description: "Подходящ за офиси." }), [])).toEqual([]);
    expect(segmentsOf(probe({ productType: "Перваз", description: "Подходящ за офиси." }), [])).toEqual([]);
  });

  it("всяко съвпадение носи причината от правилото", () => {
    const ev = segmentEvidence(probe({ description: "Подходящ за училища." }), []);
    expect(ev).toEqual([{ segment: "uchilishta", type: "clause", why: expect.any(String) }]);
    expect(ev[0].why.length).toBeGreaterThan(10);
  });

  it("всеки вид обект в менюто има правила и поне minSeries продукта в данните", () => {
    const { series } = JSON.parse(readFileSync("data/catalog.json", "utf8")) as { series: Series[] };
    const categories = JSON.parse(readFileSync("data/categories.json", "utf8")) as Category[];
    const counts = segmentCounts(tagSegments(series, categories));
    for (const s of segments) {
      expect(segmentRules.segments.some((r) => r.id === s.id), s.id).toBe(true);
      expect(counts[s.id], s.id).toBeGreaterThanOrEqual(segmentRules.minSeries);
    }
  });
});
