import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import clearance from "@/data/clearance.json";
import { snapshotDataFile, snapshotFile, snapshotKey } from "./snapshots";

const key = (url: string) => {
  const parsed = new URL(url, "https://site.test");
  return snapshotKey(parsed.pathname, parsed.searchParams);
};

describe("ready-made pages", () => {
  it("serves addresses without parameters from the ready-made page", () => {
    expect(key("/")).toBe("/index");
    for (const url of ["/podove", "/banya/plochki", "/podove/laminat/egger-classic", "/tarsene", "/pomoshtnik", "/kategorii/promotsii", "/blog/statia", "/shourum"]) expect(key(url), url).toBe(url);
  });

  it("ignores parameters the server does not read: the page file stays the same", () => {
    for (const [url, file] of [["/podove?utm_source=x", "/podove"], ["/podove?ton=light&utm_source=x", "/podove"], ["/?x=1", "/index"], ["/?fbclid=abc", "/index"], ["/shourum?q=x", "/shourum"],
      ["/vizualizator?material=item-1", "/vizualizator"], ["/konfigurator-vrati?kol=trend", "/konfigurator-vrati"], ["/podove/laminat?_rsc=abc", "/podove/laminat"]]) expect(key(url), url).toBe(file);
  });

  it("leaves the pages the server draws from the address to Next", () => {
    for (const url of ["/pomoshtnik?pomeshtenie=hol&vid=floors&vizhiya=light", "/pomoshtnik?vid=floors", "/sravnenie?artikuli=item-1,item-2", "/moyata-staya?p=abc", "/moyata-staya/pechat?p=abc", "/konfigurator-vrati/pechat?m=x"]) expect(key(url), url).toBeNull();
    for (const url of ["/api/inquiries", "/admin", "/bg/item/12/x.htm", "/p/c/123", "/idx/search.json"]) expect(key(url), url).toBeNull();
  });

  it("serves filtered lists and search from the ready-made page: the browser filters (decisions 131, 132)", () => {
    expect(key("/podove?ton=light")).toBe("/podove");
    expect(key("/podove/laminat?za=kuhnya-banya&ton=light,natural&podredi=asc&stranitsa=2")).toBe("/podove/laminat");
    expect(key("/banya/sanitaren-fayans/smesiteli?pokritie=cherno&bez=montazh")).toBe("/banya/sanitaren-fayans/smesiteli");
    expect(key("/tarsene?q=laminat")).toBe("/tarsene");
    expect(key("/tarsene?q=vrata&razdel=doors&marka=dre")).toBe("/tarsene");
  });

  it("serves a product with a chosen colour from its own ready-made page", () => {
    expect(key("/podove/laminat/x?tsvyat=dab-naturalen")).toBe("/v/podove/laminat/x/dab-naturalen");
    expect(key("/podove/laminat/x?tsvyat=dab-naturalen&_rsc=abc&utm_source=x")).toBe("/v/podove/laminat/x/dab-naturalen");
    // стойност, която не става за част от път, остава за Next
    expect(key("/podove/laminat/x?tsvyat=a%2Fb")).toBeNull();
    expect(key("/podove/laminat/x?tsvyat=..")).toBeNull();
    expect(key("/podove/laminat/x?tsvyat=a&tsvyat=b")).toBeNull();
    // цвят има само на страницата на продукт
    expect(key("/podove/laminat?tsvyat=dab")).toBeNull();
    expect(key("/blog/a/b?tsvyat=dab")).toBeNull();
  });

  it("serves the first two steps of the product finder from their own files", () => {
    expect(key("/pomoshtnik?pomeshtenie=hol")).toBe("/q/pomoshtnik/hol/-");
    expect(key("/pomoshtnik?pomeshtenie=hol&vid=walls")).toBe("/q/pomoshtnik/hol/walls");
  });

  it("serves the offers by section and page from their own files", () => {
    expect(key("/kategorii/promotsii?razdel=banya")).toBe("/q/kategorii/promotsii/banya/1");
    expect(key("/kategorii/promotsii?razdel=banya&stranitsa=3")).toBe("/q/kategorii/promotsii/banya/3");
    expect(key("/kategorii/razprodazhba?stranitsa=2")).toBe("/q/kategorii/razprodazhba/vsichki/2");
    expect(key("/kategorii/promotsii?stranitsa=1")).toBe("/kategorii/promotsii");
    expect(key("/kategorii/promotsii?razdel=nyama")).toBeNull();
    expect(key("/kategorii/promotsii?stranitsa=0")).toBeNull();
  });

  it("never maps an address onto another page's file", () => {
    for (const url of ["/v/podove/laminat/x/dab", "/v", "/q/kategorii/promotsii/banya/1", "/podove//laminat", "/podove/", "/a b"]) expect(key(url), url).toBeNull();
    expect(snapshotKey("/podove/../admin", new URLSearchParams())).toBeNull();
    expect(snapshotFile("/index")).toBe("/_html/index.html");
    expect(snapshotFile("/podove/laminat")).toBe("/_html/podove/laminat.html");
    expect(snapshotDataFile("/index")).toBe("/_rsc/index.rsc");
  });
});

describe("clearance list", () => {
  it("matches the products listed in the old clearance category", () => {
    const products = JSON.parse(readFileSync(path.resolve(import.meta.dirname, "../../data/products.json"), "utf8")) as { id: string; listedIn?: string[] }[];
    expect(clearance).toEqual(products.filter((product) => product.listedIn?.includes("cat-284")).map((product) => product.id));
  });
});
