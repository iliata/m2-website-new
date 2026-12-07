import { describe, expect, it } from "vitest";
import { csvCell, toCsv } from "./csv";

describe("износ в CSV", () => {
  it("клетка, която започва като формула, остава текст", () => {
    for (const bad of ["=1+1", "+359 000", "-2", "@SUM(A1)", "\t=x", "\r=x"]) expect(csvCell(bad).startsWith(`"'`)).toBe(true);
    expect(csvCell('=HYPERLINK("http://primer.test")')).toBe(`"'=HYPERLINK(""http://primer.test"")"`);
  });

  it("кавички, запетаи и нови редове не чупят реда", () => {
    expect(csvCell('Казва "здравей"; после, нов\nред')).toBe('"Казва ""здравей""; после, нов\nред"');
    expect(csvCell(null)).toBe('""');
  });

  it("BOM за кирилицата в Excel", () => {
    expect(toCsv([["а", "б"]])).toBe('﻿"а";"б"\r\n');
  });
});
