import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { roomProductsHref, rooms } from "@/content/rooms";
import { buildRedirectTable, READY, resolveRedirect } from "./redirect-table";

const base = JSON.parse(readFileSync("data/redirects.json", "utf8")) as { from: string; to: string }[];
const table = buildRedirectTable(base);

describe("махнатите страници „По помещение“ (DECISIONS.md № 54)", () => {
  it("всеки стар адрес води с едно пренасочване към същата цел като „Към продуктите“", () => {
    for (const r of rooms) {
      const to = resolveRedirect(table, `/pomeshtenia/${r.id}`);
      expect(to, r.id).toBe(roomProductsHref(r.id));
      expect(READY.test(to!), r.id).toBe(true);
      expect(resolveRedirect(table, to!.split("?")[0]), `${r.id}: целта не пренасочва отново`).toBeNull();
    }
  });

  it("списъкът води към „За дома“, не към началната", () => {
    expect(resolveRedirect(table, "/pomeshtenia")).toBe("/obekti/dom");
  });
});
