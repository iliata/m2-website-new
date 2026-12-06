import { describe, expect, it } from "vitest";
import { humanMeasure, shownCode, soldByArea } from "./presentation";
import type { Series } from "./types";

const series = (units: (string | undefined)[]) =>
  ({ variants: units.map((unit) => ({ price: unit ? { amount: 1, currency: "EUR", unit } : undefined })) }) as unknown as Series;

describe("shownCode", () => {
  it("скрива вътрешните номера", () => {
    expect(shownCode("6965283119737867821")).toBeUndefined();
    expect(shownCode("11014")).toBeUndefined();
    expect(shownCode(undefined)).toBeUndefined();
  });
  it("пази истинския код на модела", () => {
    expect(shownCode("A5B1350CN0")).toBe("A5B1350CN0");
  });
});

describe("soldByArea", () => {
  it("решава по цената", () => {
    expect(soldByArea(series(["м²"]), "doors")).toBe(true);
    expect(soldByArea(series(["бр."]), "boards")).toBe(false);
  });
  it("без цена — по вида", () => {
    expect(soldByArea(series([undefined]), "tiles")).toBe(true);
    expect(soldByArea(series([undefined]), "gallery")).toBe(false);
  });
});

describe("humanMeasure", () => {
  it("мерките на български", () => {
    expect(humanMeasure("2043mm, 1983mm")).toBe("2043 мм, 1983 мм");
    expect(humanMeasure("9.4 mm")).toBe("9,4 мм");
    expect(humanMeasure("Панелно")).toBe("Панелно");
  });
});
