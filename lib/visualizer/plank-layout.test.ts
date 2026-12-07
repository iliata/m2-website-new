import { describe, expect, it } from "vitest";
import {
  BEVEL_MM, DEFAULT_GLOSS, DEFAULT_PLANK, MICRO_BEVEL_MM, MIN_STAGGER,
  bevelOf, chevronPlank, floorLaying, herringbonePlank, parseDimensions, patternsOf, plainText, plankAt, rowOffset, straightParams, straightPlank,
} from "./plank-layout";

describe("parseDimensions: размерът на дъската от свободен текст", () => {
  it("чете милиметри в различен запис", () => {
    expect(parseDimensions("Ламинат Дъб 193 x 1380 x 8 mm")).toEqual({ widthMm: 193, lengthMm: 1380 });
    expect(parseDimensions("1380×193")).toEqual({ widthMm: 193, lengthMm: 1380 });
    expect(parseDimensions("паркет 140/700/15")).toEqual({ widthMm: 140, lengthMm: 700 });
    expect(parseDimensions("270 х 2200 мм, 11 мм")).toEqual({ widthMm: 270, lengthMm: 2200 });
  });
  it("обръща сантиметрите в милиметри", () => {
    expect(parseDimensions("24,4 х 126,1 см")).toEqual({ widthMm: 244, lengthMm: 1261 });
  });
  it("не измисля размер, когато няма ясна двойка числа", () => {
    expect(parseDimensions("Дъб натурален, клас 32")).toEqual({});
    expect(parseDimensions("60 x 60 см")).toEqual({});
    expect(parseDimensions(null)).toEqual({});
  });
});

describe("bevelOf: фаската според текста на продукта", () => {
  it("4V и V4 са от четирите страни, 2V по дългите", () => {
    expect(bevelOf("Дъб Алпийски 4V")).toEqual({ sides: 4, mm: BEVEL_MM });
    expect(bevelOf("клас 33, V4")).toEqual({ sides: 4, mm: BEVEL_MM });
    expect(bevelOf("Ламинат 2V 8 мм")).toEqual({ sides: 2, mm: BEVEL_MM });
  });
  it("микрофаската е по-тясна", () => {
    expect(bevelOf("с микрофаска")).toEqual({ sides: 4, mm: MICRO_BEVEL_MM });
  });
  it("„фаска“ и „V-фуга“ без брой са от четирите страни", () => {
    expect(bevelOf("с фаска")).toEqual({ sides: 4, mm: BEVEL_MM });
    expect(bevelOf("V-фуга")).toEqual({ sides: 4, mm: BEVEL_MM });
  });
  it("без такава дума няма фаска; буквите V в думи не се броят", () => {
    expect(bevelOf("Дъб натурален", null, undefined)).toEqual({ sides: 0, mm: 0 });
    expect(bevelOf("SPC VINYL 4VINYL")).toEqual({ sides: 0, mm: 0 });
  });
});

describe("patternsOf: подредбите, които продуктът позволява", () => {
  it("обикновените дъски се редят на редове", () => {
    expect(patternsOf("wide", null, "Дъб 193 x 1380")).toEqual(["straight"]);
    expect(patternsOf(null, null)).toEqual(["straight"]);
  });
  it("рибена кост: от вида в данните или от името", () => {
    expect(patternsOf("herringbone", null, "Дъб")).toEqual(["herringbone"]);
    expect(patternsOf("narrow", null, "Паркет SPINA 140x700")).toEqual(["herringbone"]);
    expect(patternsOf(null, null, "ламинат рибена кост")).toEqual(["herringbone"]);
  });
  it("шеврон: от името, и когато видът е „herringbone“", () => {
    expect(patternsOf("herringbone", null, "Дъб CHEVRON")).toEqual(["chevron"]);
    expect(patternsOf(null, null, "унгарска елха")).toEqual(["chevron"]);
  });
  it("готовата подредба от данните има предимство", () => {
    expect(patternsOf("herringbone", "straight", "chevron")).toEqual(["straight"]);
    expect(patternsOf("wide", "tile", "Дъб")).toEqual(["straight"]);
  });
});

describe("floorLaying: всичко за реденето на един под", () => {
  it("взима размера от полето за размер", () => {
    const l = floorLaying({ format: { widthMm: 193, lengthMm: 1380 }, name: "Дъб 4V", atlas: { widthMm: 150, lengthMm: 900 } });
    expect(l).toMatchObject({ widthMm: 193, lengthMm: 1380, bevel: { sides: 4 }, patterns: ["straight"], gloss: DEFAULT_GLOSS });
    expect(l.assumedSize).toBeUndefined();
  });
  it("без поле чете етикета и името", () => {
    expect(floorLaying({ formatLabel: "140 × 700 мм, 15 мм", name: "Паркет" })).toMatchObject({ widthMm: 140, lengthMm: 700 });
    expect(floorLaying({ name: "Ламинат 1380 x 193 x 8" }).assumedSize).toBeUndefined();
  });
  it("без размер в данните: мострата, после обичайният размер (и го отбелязва)", () => {
    expect(floorLaying({ name: "Дъб", atlas: { widthMm: 150, lengthMm: 900 } })).toMatchObject({ widthMm: 150, lengthMm: 900, assumedSize: "atlas" });
    expect(floorLaying({ name: "Дъб" })).toMatchObject({ ...DEFAULT_PLANK, assumedSize: "default" });
  });
  it("разменени ширина и дължина се оправят", () => {
    expect(floorLaying({ format: { widthMm: 1380, lengthMm: 193 } })).toMatchObject({ widthMm: 193, lengthMm: 1380 });
  });
  it("дъски в няколко дължини: пази обхвата", () => {
    const l = floorLaying({ format: { widthMm: 120, lengthRangeMm: [450, 1800] }, atlas: { widthMm: 120, lengthMm: 1000 } });
    expect(l.lengthRangeMm).toEqual([450, 1800]);
  });
  it("името на варианта решава подредбата, не общият текст на серията", () => {
    const l = floorLaying({ format: { widthMm: 193, lengthMm: 1380 }, name: "Дъб", plankKind: "wide", texts: ["В серията има и рибена кост, с фаска 4V"] });
    expect(l.patterns).toEqual(["straight"]);
    expect(l.bevel.sides).toBe(4);
  });
  it("фаската от името на варианта има предимство пред серията", () => {
    expect(floorLaying({ name: "Дъб 2V", texts: ["4V"] }).bevel.sides).toBe(2);
  });
  it("гланцът от данните се ограничава в 0–1", () => {
    expect(floorLaying({ gloss: 0 }).gloss).toBe(0);
    expect(floorLaying({ gloss: 3 }).gloss).toBe(1);
    expect(floorLaying({ gloss: null }).gloss).toBe(DEFAULT_GLOSS);
  });
});

describe("plainText", () => {
  it("маха HTML", () => {
    expect(plainText("<p>Дъб&nbsp;<b>4V</b></p>")).toBe("Дъб 4V");
  });
});

describe("редове: разминати челни фуги", () => {
  it("съседните редове се разминават поне с MIN_STAGGER от дължината", () => {
    for (const seed of [1, 2, 7])
      for (let row = -200; row < 200; row++) {
        const d = Math.abs(rowOffset(row + 1, seed) - rowOffset(row, seed));
        expect(Math.min(d, 1 - d)).toBeGreaterThanOrEqual(MIN_STAGGER);
      }
  });
  it("еднакви дъски: всяка е дълга точно колкото е в данните", () => {
    for (let x = -5000; x < 5000; x += 137) {
      const hit = straightPlank(x, 400, 193, 1380, 0, 1);
      expect(hit.length).toBeCloseTo(1380, 6);
      expect(hit.along).toBeGreaterThanOrEqual(0);
      expect(hit.along).toBeLessThan(1380);
      expect(hit.across).toBeCloseTo(400 - 2 * 193, 6);
    }
  });
  it("дъски в няколко дължини: дължините са различни и в обхвата от данните", () => {
    const { cell, jitter } = straightParams({ lengthMm: 1125, lengthRangeMm: [450, 1800] });
    const lengths = new Set<number>();
    for (let row = 0; row < 30; row++)
      for (let x = 0; x < 30000; x += 53) {
        const hit = straightPlank(x, row * 120 + 5, 120, cell, jitter, 1);
        expect(hit.length).toBeGreaterThanOrEqual(450 - 1e-6);
        expect(hit.length).toBeLessThanOrEqual(1800 + 1e-6);
        expect(hit.along).toBeGreaterThanOrEqual(0);
        expect(hit.along).toBeLessThanOrEqual(hit.length);
        lengths.add(Math.round(hit.length));
      }
    expect(lengths.size).toBeGreaterThan(50);
  });
  it("същата точка попада винаги в същата дъска, а съседните точки от двете страни на фугата в различни", () => {
    const a = straightPlank(100, 100, 193, 1380, 0, 1), b = straightPlank(100, 100, 193, 1380, 0, 1);
    expect(a).toEqual(b);
    expect(straightPlank(100, 192, 193, 1380, 0, 1).id[0]).not.toBe(straightPlank(100, 194, 193, 1380, 0, 1).id[0]);
  });
});

describe("рибена кост и шеврон: дъските покриват пода без дупки и застъпване", () => {
  it("рибена кост: всяка точка е в точно една дъска с истинския размер", () => {
    for (const [w, l] of [[140, 700], [120, 600], [90, 400], [193, 1380]] as const) {
      const area = new Map<string, number>();
      const step = 3, half = l * 2.5;
      let bad = 0;
      for (let x = -half; x < half; x += step)
        for (let y = -half; y < half; y += step) {
          const hit = herringbonePlank(x + 0.37, y + 0.11, w, l);
          if (!hit || hit.along < 0 || hit.along >= l || hit.across < 0 || hit.across >= w) { bad++; continue; }
          const key = hit.id.join(",");
          area.set(key, (area.get(key) ?? 0) + step * step);
        }
      expect(bad).toBe(0);
      // дъските изцяло вътре в пробното поле имат площ ширина × дължина (с грешката на пробната мрежа)
      const full = [...area.values()].filter((a) => a > w * l * 0.94);
      expect(full.length).toBeGreaterThan(10);
      expect(Math.max(...full)).toBeLessThan(w * l * 1.06);
    }
  });
  it("рибена кост: двете посоки дъски са поравно", () => {
    let lying = 0, upright = 0;
    for (let x = 0; x < 4000; x += 11)
      for (let y = 0; y < 4000; y += 11) {
        const hit = herringbonePlank(x, y, 140, 700);
        if (hit?.id[2]) upright++;
        else lying++;
      }
    expect(lying / upright).toBeGreaterThan(0.95);
    expect(lying / upright).toBeLessThan(1.05);
  });
  it("шеврон: мястото напречно е в рамките на ширината, а съседните колони са огледални", () => {
    const w = 120, l = 600;
    const column = l * Math.SQRT1_2;
    for (let x = -2000; x < 2000; x += 13)
      for (let y = -2000; y < 2000; y += 13) {
        const hit = chevronPlank(x, y, w, l);
        expect(hit.across).toBeGreaterThanOrEqual(0);
        expect(hit.across).toBeLessThan(w + 1e-6);
        expect(hit.end).toBeGreaterThanOrEqual(0);
        expect(hit.end).toBeLessThanOrEqual(column / 2 + 1e-6);
      }
    const left = chevronPlank(column - 50, 300, w, l), right = chevronPlank(column + 50, 300, w, l);
    expect(left.id[1]).toBe(0);
    expect(right.id[1]).toBe(1);
    // на еднакво разстояние от общата линия двете дъски са на същото място напречно: шарката е огледална
    expect(left.across).toBeCloseTo(right.across, 6);
  });
  it("plankAt избира подредбата", () => {
    const laying = { widthMm: 140, lengthMm: 700 };
    expect(plankAt("herringbone", laying, 10, 10)).not.toBeNull();
    expect(plankAt("chevron", laying, 10, 10)?.length).toBe(700);
    expect(plankAt("straight", laying, 10, 10)?.length).toBeCloseTo(700, 6);
  });
});
