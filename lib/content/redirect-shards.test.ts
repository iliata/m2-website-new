import { describe, expect, it } from "vitest";
import redirects from "@/data/redirects.json";
import { buildRedirectShards, createShardedRedirects } from "./redirect-shards";
import { buildRedirectTable, resolveRedirect, type BaseRedirect } from "./redirect-table";

const base = redirects as BaseRedirect[];

function sharded(overrides: Parameters<typeof buildRedirectTable>[1] = []) {
  const table = buildRedirectTable(base, overrides);
  const files = buildRedirectShards(table);
  const reads: string[] = [];
  const source = createShardedRedirects(async (name) => {
    reads.push(name);
    return files.get(name) ?? null;
  });
  return { table, files, reads, source };
}

describe("redirects in shards", () => {
  it("gives the same answer as the whole table for every old address", async () => {
    const { table, source } = sharded();
    for (const { from } of base) {
      const address = from.replace(":page(\\d+)", "7");
      expect(await source.resolve(address), address).toBe(resolveRedirect(table, address));
    }
  });

  it("gives the same answer for addresses that are not in the list, encoded ones and decided ones", async () => {
    const decided = base.find((r) => !r.from.includes(":page"))!.from;
    const { table, source } = sharded([{ from: decided, to: null, decision: "няма нова страница" }]);
    const encoded = base.find((r) => /[^\x00-\x7f]/.test(r.from))?.from;
    const addresses = ["/bg/няма-такъв.htm", "/bg", "/bg/4/produkti.htm", "/blog/nyama", decided, "/bg/%E0%A4%A", ...(encoded ? [encodeURI(encoded)] : [])];
    for (const address of addresses) expect(await source.resolve(address), address).toBe(resolveRedirect(table, address));
    expect(await source.resolve(decided)).toBeNull();
  });

  it("reads one small file for an exact address, and each file once", async () => {
    const { files, reads, source } = sharded();
    const from = base.find((r) => !r.from.includes(":page") && r.to.startsWith("/podove"))!.from;
    await source.resolve(from);
    await source.resolve(from);
    expect(reads).toHaveLength(1);
    const largest = Math.max(...[...files.values()].map((text) => text.length));
    expect(largest).toBeLessThan(64 * 1024);
  });
});
