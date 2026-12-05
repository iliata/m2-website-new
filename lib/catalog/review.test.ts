import { describe, expect, it } from "vitest";
import { answersCsv, applyAnswers, parseAnswersCsv, parseReviewCsv, reviewRows, toCsv } from "./review";
import type { Series, Variant } from "./types";

const v = (over: Partial<Variant> = {}): Variant => ({
  id: "item-1",
  slug: "item-1",
  code: "1",
  name: "SKEMA X ROVERE",
  colorName: "Rovere",
  format: {},
  formatLabel: null,
  images: [],
  price: null,
  oldPrice: null,
  secondaryPrice: null,
  isPromo: false,
  availability: "unknown",
  visualizer: { textureUrl: null, textureSizeMm: null, layingPattern: null, gloss: null, cutoutUrl: null },
  ...over,
});

const s = (over: Partial<Series> = {}): Series => ({
  id: "series-skema-x",
  slug: "skema-x",
  name: "Skema X",
  brand: "Skema",
  collection: "X",
  sectionId: "floors",
  categoryId: "cat-38",
  description: "",
  characteristics: {
    moisture: { value: "none", source: "category", confident: false, note: "описанието казва: „устойчив на вода“" },
    durability: { value: "family", source: "table", confident: true, note: "клас 32" },
  },
  attributes: {},
  variants: [v({ tone: { value: "light", source: "photo", confident: false, note: "снимката е тъмна" } })],
  priceFrom: null,
  groupingConfident: false,
  groupingNote: "в данните няма колекция",
  ...over,
});

describe("reviewRows", () => {
  it("извежда само несигурното: групиране, характеристики, тон", () => {
    const rows = reviewRows([s()]);
    expect(rows.map((r) => r.key)).toEqual(["skema-x#grouping", "skema-x#moisture", "item-1#tone"]);
    expect(rows[1]).toMatchObject({ series: "Skema X", field: "Влага", proposed: "Не е за влажни помещения" });
    expect(rows[2]).toMatchObject({ variant: "Rovere", field: "Цвят", proposed: "Светъл", reason: "снимката е тъмна" });
  });
});

describe("toCsv / parseAnswersCsv", () => {
  it("CSV за Excel на български: BOM, точка и запетая, кавички при нужда", () => {
    const csv = toCsv(reviewRows([s()]));
    expect(csv.startsWith("﻿Ключ;Серия;Вариант;Поле;Предложено;Защо;Отговор")).toBe(true);
    expect(csv).toContain('"описанието казва: „устойчив на вода“"');
  });
  it("чете обратно попълнения файл", () => {
    const csv = toCsv(reviewRows([s()])).replace(/;\r\n/g, ";да\r\n");
    const answers = parseAnswersCsv(csv);
    expect(answers).toHaveLength(3);
    expect(answers[0]).toEqual({ key: "skema-x#grouping", answer: "да" });
  });
});

describe("applyAnswers", () => {
  it("„да“ потвърждава, „не“ маха, друг текст е поправка", () => {
    const series = [s()];
    const n = applyAnswers(series, [
      { key: "skema-x#grouping", answer: "Да" },
      { key: "skema-x#moisture", answer: "За кухня и коридор" },
      { key: "item-1#tone", answer: "не" },
    ]);
    expect(n).toBe(3);
    expect(series[0].groupingConfident).toBe(true);
    expect(series[0].characteristics.moisture).toMatchObject({ value: "kitchen", source: "review", confident: true });
    expect(series[0].variants[0].tone).toBeUndefined();
  });
  it("непозната поправка не се прилага", () => {
    const series = [s()];
    expect(applyAnswers(series, [{ key: "skema-x#moisture", answer: "мокро" }])).toBe(0);
    expect(series[0].characteristics.moisture?.confident).toBe(false);
  });
});

describe("решенията без ръчен преглед (answers.csv с източник)", () => {
  const row = (key: string, field = "Цвят") => ({ key, series: "Skema X", variant: "Rovere", field, proposed: "Светъл", reason: "AI; „по снимката“", answer: "" });

  it("чете review.csv обратно (и с кавички, „;“ и BOM)", () => {
    const rows = [row("item-1#tone"), { ...row("x#moisture", "Влага"), reason: "a;b" }];
    expect(parseReviewCsv(toCsv(rows))).toEqual(rows);
  });

  it("answers.csv пази и източника; build-catalog чете само отговора", () => {
    const csv = answersCsv([
      { ...row("item-1#tone"), answer: "да", source: "авто" },
      { ...row("item-2#tone"), answer: "Тъмен", source: "по име" },
    ]);
    expect(csv.split("\r\n")[0]).toContain("Източник");
    expect(parseAnswersCsv(csv)).toEqual([
      { key: "item-1#tone", answer: "да" },
      { key: "item-2#tone", answer: "Тъмен" },
    ]);
    expect(parseReviewCsv(csv).map((r) => r.source)).toEqual(["авто", "по име"]);
  });

  it("„не знаем“ не пипа нищо: стойността остава несигурна и не се показва", () => {
    const series = [s()];
    const n = applyAnswers(series, [
      { key: "item-1#tone", answer: "не знаем" },
      { key: "skema-x#moisture", answer: "не знаем" },
      { key: "skema-x#grouping", answer: "не знаем" },
    ]);
    expect(n).toBe(0);
    expect(series[0].variants[0].tone?.confident).toBe(false);
    expect(series[0].characteristics.moisture?.confident).toBe(false);
    expect(series[0].groupingConfident).toBe(false);
  });
});
