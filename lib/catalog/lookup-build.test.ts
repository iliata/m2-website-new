import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { catalog } from "@/lib/catalog";
import { finderChoices, finderFile, finderPairs, lookupFiles } from "./lookup-build";
import { finderFileName, finderKey, LOOKUP_BUCKETS, lookupBucket, lookupFileName } from "./lookup-key";
import { resolveShared } from "@/lib/project/resolve";
import { encodeShare } from "@/lib/project/state";
import { CategoryTree } from "./routes";
import { parseDiscovery, shortlist } from "./discovery";

const never = () => false;

describe("the static files behind the pages with a personal choice", () => {
  it("puts every variant in exactly one lookup file, under a stable bucket", async () => {
    const [all, categories] = await Promise.all([catalog.listSeries(), catalog.categories()]);
    const files = lookupFiles(all, new CategoryTree(categories), never);
    const variants = all.flatMap((series) => series.variants);
    expect(files.size).toBeLessThanOrEqual(LOOKUP_BUCKETS);
    expect([...files.values()].reduce((sum, file) => sum + Object.keys(file.items).length, 0)).toBe(new Set(variants.map(({ id }) => id)).size);
    const sample = variants[Math.floor(variants.length / 2)];
    const entry = files.get(lookupFileName(lookupBucket(sample.id)))?.items[sample.id];
    expect(entry?.c).toBe(sample.code);
    expect(entry?.h.startsWith("/")).toBe(true);
    expect(lookupBucket(sample.id)).toBe(lookupBucket(sample.id));
    expect(lookupBucket("item-1")).toMatch(/^[0-9a-f]{2}$/u);
  });

  it("carries the comparison rows only for products that can be compared, and never an empty value", async () => {
    const [all, categories] = await Promise.all([catalog.listSeries(), catalog.categories()]);
    const entries = [...lookupFiles(all, new CategoryTree(categories), never).values()].flatMap((file) => Object.values(file.items));
    expect(entries.some((entry) => entry.k && entry.t && Object.keys(entry.t).length > 0)).toBe(true);
    for (const entry of entries) {
      expect(!!entry.k).toBe(!!entry.t);
      for (const value of Object.values(entry.t ?? {})) expect(value).toBeTruthy();
    }
  });

  it("resolves a shared project from the lookup entries and counts what is gone", () => {
    const text = encodeShare([{ variantId: "a-1", room: "hol" }, { variantId: "b-2" }, { variantId: "gone", room: "hol" }]);
    const project = resolveShared(text, { "a-1": { n: "Под, дъб", c: "K1", h: "/podove/x", s: "8 мм" }, "b-2": { n: "Врата", c: "K2", h: "/vrati/y", i: "/img/y.webp" } });
    expect(project.count).toBe(2);
    expect(project.missing).toBe(1);
    expect(project.groups.flatMap((group) => group.items.map((item) => `${group.room}:${item.code}:${item.size}`))).toEqual(["hol:K1:8 мм", "null:K2:null"]);
  });

  it("has a finder file for every room and kind with preferences, with the same picks the page used to compute", async () => {
    const pairs = finderPairs();
    expect(pairs.map(({ room, kind }) => finderFileName(room, kind))).toContain("finder.hol.floors");
    expect(pairs.every(({ kind }) => kind === "floors" || kind === "tiles")).toBe(true);
    expect(finderChoices("hol", "floors")).toHaveLength(96);
    expect(finderChoices("banya", "tiles")).toHaveLength(20);

    const [all, categories] = await Promise.all([catalog.listSeries(), catalog.categories()]);
    const tree = new CategoryTree(categories);
    const file = finderFile(all, tree, "banya", "tiles", new Set(), never);
    expect(Object.keys(file.picks)).toHaveLength(20);
    // адресът от чиповете води до същия ключ и същия подбор
    const choice = parseDiscovery({ pomeshtenie: "banya", vid: "tiles", vizhiya: "grey", byudzhet: "60" });
    const expected = shortlist(all, tree, choice).items;
    expect(file.picks[finderKey(choice)].map(([id]) => id)).toEqual(expected.map(({ variant }) => variant.id));
    for (const picks of Object.values(file.picks)) for (const [id] of picks) expect(file.cards[id]?.href.startsWith("/")).toBe(true);
    expect(finderKey({ needs: ["water", "heating"] })).toBe(finderKey({ needs: ["heating", "water"] }));
  });
});
