import { describe, expect, it } from "vitest";
import { rgbToLab, toneFromRgb } from "./tone";

describe("rgbToLab", () => {
  it("бяло и черно", () => {
    expect(rgbToLab(255, 255, 255).L).toBeCloseTo(100, 0);
    expect(rgbToLab(0, 0, 0).L).toBeCloseTo(0, 0);
  });
  it("сивото няма наситеност", () => {
    const { a, b } = rgbToLab(128, 128, 128);
    expect(Math.hypot(a, b)).toBeLessThan(1);
  });
});

describe("toneFromRgb (средният цвят на снимката на дъската)", () => {
  it("избелен дъб → бял", () => {
    expect(toneFromRgb(232, 226, 216)).toMatchObject({ tone: "white", confident: true });
  });
  it("светъл дъб → светъл", () => {
    expect(toneFromRgb(214, 190, 155)).toMatchObject({ tone: "light", confident: true });
  });
  it("блед дъб с малко наситеност → светъл (L 61–68 и C < 20 на снимките на стария сайт)", () => {
    expect(toneFromRgb(170, 158, 140)).toMatchObject({ tone: "light" });
  });
  it("мед/естествен дъб → естествен", () => {
    expect(toneFromRgb(176, 128, 78)).toMatchObject({ tone: "natural", confident: true });
  });
  it("сив дъб → сив", () => {
    expect(toneFromRgb(150, 146, 140)).toMatchObject({ tone: "grey", confident: true });
  });
  it("орех / венге → тъмен", () => {
    expect(toneFromRgb(78, 56, 42)).toMatchObject({ tone: "dark", confident: true });
  });
  it("на границата → несигурно (за поглед от Claude Code)", () => {
    expect(toneFromRgb(180, 150, 115)).toMatchObject({ tone: "natural", confident: false });
  });
});

describe("цвят извън дървото (червено, зелено, синьо) → несигурно", () => {
  it("червен PVC не е „тъмен“, зелен не е „естествен“, син — също", () => {
    expect(toneFromRgb(140, 30, 35)).toMatchObject({ confident: false, offHue: true });
    expect(toneFromRgb(40, 150, 90)).toMatchObject({ confident: false, offHue: true });
    expect(toneFromRgb(80, 120, 190)).toMatchObject({ confident: false, offHue: true });
  });
  it("дървото и сивото не са засегнати", () => {
    expect(toneFromRgb(176, 128, 78)).toMatchObject({ offHue: false });
    expect(toneFromRgb(78, 56, 42)).toMatchObject({ offHue: false });
    expect(toneFromRgb(150, 146, 140)).toMatchObject({ offHue: false });
  });
});
