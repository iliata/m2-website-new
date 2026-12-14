import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import clearance from "@/data/clearance.json";
import { snapshotFile, snapshotKey } from "./snapshots";

const key = (url: string) => {
  const parsed = new URL(url, "https://site.test");
  return snapshotKey(parsed.pathname, parsed.searchParams);
};

describe("ready-made pages", () => {
  it("serves addresses without parameters from the ready-made page", () => {
    expect(key("/")).toBe("/index");
    for (const url of ["/podove", "/banya/plochki", "/podove/laminat/egger-classic", "/tarsene", "/pomoshtnik", "/kategorii/promotsii", "/blog/statia", "/shourum"]) expect(key(url), url).toBe(url);
  });

  it("leaves any other parameter to Next", () => {
    for (const url of ["/pomoshtnik?pomeshtenie=hol", "/podove?utm_source=x", "/podove?ton=light&utm_source=x", "/?x=1", "/?ton=light", "/shourum?q=x", "/podove/laminat/x?tsvyat=dab&sharka=1"]) expect(key(url), url).toBeNull();
  });

  it("serves filtered lists and search from the ready-made page: the browser filters (decisions 131, 132)", () => {
    expect(key("/podove?ton=light")).toBe("/podove");
    expect(key("/podove/laminat?za=kuhnya-banya&ton=light,natural&podredi=asc&stranitsa=2")).toBe("/podove/laminat");
    expect(key("/banya/sanitaren-fayans/smesiteli?pokritie=cherno&bez=montazh")).toBe("/banya/sanitaren-fayans/smesiteli");
    expect(key("/tarsene?q=laminat")).toBe("/tarsene");
    expect(key("/tarsene?q=vrata&razdel=doors&marka=dre")).toBe("/tarsene");
  });

  it("serves a product with only a chosen colour from its own ready-made page", () => {
    expect(key("/podove/laminat/x?tsvyat=dab-naturalen")).toBe("/v/podove/laminat/x/dab-naturalen");
    // стойност, която не става за част от път, остава за Next
    expect(key("/podove/laminat/x?tsvyat=a%2Fb")).toBeNull();
    expect(key("/podove/laminat/x?tsvyat=..")).toBeNull();
    expect(key("/podove/laminat/x?tsvyat=a&tsvyat=b")).toBeNull();
    // цвят има само на страницата на продукт
    expect(key("/podove/laminat?tsvyat=dab")).toBeNull();
    expect(key("/blog/a/b?tsvyat=dab")).toBeNull();
  });

  it("never maps an address onto another page's file", () => {
    for (const url of ["/v/podove/laminat/x/dab", "/v", "/podove//laminat", "/podove/", "/a b"]) expect(key(url), url).toBeNull();
    expect(snapshotKey("/podove/../admin", new URLSearchParams())).toBeNull();
    expect(snapshotFile("/index")).toBe("/_html/index.html");
    expect(snapshotFile("/podove/laminat")).toBe("/_html/podove/laminat.html");
  });
});

describe("clearance list", () => {
  it("matches the products listed in the old clearance category", () => {
    const products = JSON.parse(readFileSync(path.resolve(import.meta.dirname, "../../data/products.json"), "utf8")) as { id: string; listedIn?: string[] }[];
    expect(clearance).toEqual(products.filter((product) => product.listedIn?.includes("cat-284")).map((product) => product.id));
  });
});
