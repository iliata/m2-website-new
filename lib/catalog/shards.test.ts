import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { sections } from "@/config/sections";
import { catalogIndexItems, catalogIndexResponse, catalogSnapshot, type CatalogQuery } from "./agent-index";
import { AGENT_INDEX_PAGE, buildAgentIndexShards, createShardedAgentIndex, createShardedCatalogLookup } from "./agent-index-shards";
import { exactDoc, exactProduct } from "./exact-search";
import { CategoryTree } from "./routes";
import { searchDocs, searchSeries } from "./search";
import { createShardSource } from "./shard-source";
import { buildShards, categoryNamesOf, findByCodeIn, hasPromo, LIST_CHUNK, searchDocsOf, sectionRootsOf } from "./shards";
import { emptySiteData } from "./site-fields";
import type { Category, Series } from "./types";

// истинският каталог: парчетата трябва да дават същото като четенето на целия файл
const root = path.resolve(import.meta.dirname, "../..");
const categories = JSON.parse(readFileSync(path.join(root, "data/categories.json"), "utf8")) as Category[];
const series = (JSON.parse(readFileSync(path.join(root, "data/catalog.json"), "utf8")) as { series: Series[] }).series;
const files = buildShards(categories, series);
const reads: string[] = [];
const source = createShardSource(async (name) => {
  reads.push(name);
  return files.get(name) ?? null;
});
const slugs = (list: Series[]) => list.map((s) => s.slug);
const size = (names: string[]) => names.reduce((sum, name) => sum + (files.get(name)?.length ?? 0), 0);
const total = [...files.values()].reduce((sum, text) => sum + text.length, 0);

describe("catalog shards", () => {
  it("keeps every list chunk small and every series reachable", () => {
    for (const [name, text] of files) if (name.startsWith("list/") || name.startsWith("promo.")) expect(text.length, name).toBeLessThan(LIST_CHUNK + 150_000);
    for (const [name, text] of files) if (name.startsWith("series/")) expect(text.length, name).toBeLessThan(400_000);
  });

  it("lists the same series in the same order as the whole file", async () => {
    expect(slugs(await source.listSeries())).toEqual(slugs(series));
    for (const { id } of sections) expect(slugs(await source.listSeries({ sectionId: id }))).toEqual(slugs(series.filter((s) => s.sectionId === id)));
    expect(slugs(await source.listSeries({ promo: true }))).toEqual(slugs(series.filter(hasPromo)));
    const tree = new CategoryTree(categories);
    for (const top of categories.filter((c) => !c.parentId && c.sectionId)) {
      const expected = series.filter((s) => s.sectionId === top.sectionId && tree.root(s.categoryId)?.id === top.id);
      expect(slugs(await source.listSeries({ sectionId: top.sectionId!, categoryId: top.id, withSubcategories: true })), top.slug).toEqual(slugs(expected));
      expect(slugs(await source.listSeries({ categoryId: top.id })), top.slug).toEqual(slugs(series.filter((s) => s.categoryId === top.id)));
    }
  });

  it("finds a series, a variant and a code by reading one small file each", async () => {
    for (const sample of [series[0], series[Math.floor(series.length / 2)], series.at(-1)!, series.find((s) => s.variants.length > 5)!]) {
      reads.length = 0;
      expect(await source.getSeries(sample.slug)).toEqual(sample);
      expect(reads).toHaveLength(1);
      expect(size(reads)).toBeLessThan(total / 50);
      const variant = sample.variants.at(-1)!;
      expect((await source.getVariant(variant.id))?.variant).toEqual(variant);
      expect(await source.findByCode(variant.code)).toEqual(findByCodeIn(series, variant.code));
    }
    expect(await source.getSeries("no-such-series")).toBeNull();
    expect(await source.getSeries("constructor")).toBeNull();
    expect(await source.getVariant("item-0")).toBeNull();
    expect(await source.findByCode("")).toBeNull();
  });

  it("a category list never reads the whole catalog", async () => {
    const fresh = createShardSource(async (name) => {
      reads.push(name);
      return files.get(name) ?? null;
    });
    reads.length = 0;
    await fresh.listSeries({ sectionId: "floors" });
    expect(size(reads)).toBeLessThan(total / 5);
    expect(reads.every((name) => name.startsWith("section/floors.") || name === "manifest.json")).toBe(true);
    reads.length = 0;
    await fresh.listSeries({ promo: true });
    expect(reads.every((name) => name.startsWith("promo.") || name === "manifest.json")).toBe(true);
  });

  // Workers: една заявка има право на 50 вътрешни четения в безплатния план. „Врати“ беше 133 файла (по един на
  // модел) и страницата падаше при отваряне от менюто („This page couldn't load“).
  it("reads few files for any section, any category with its subcategories and the whole catalog", async () => {
    const cold = async (filter?: Parameters<typeof source.listSeries>[0]) => {
      const seen: string[] = [];
      const fresh = createShardSource(async (name) => {
        seen.push(name);
        return files.get(name) ?? null;
      });
      await fresh.listSeries(filter);
      return seen.length;
    };
    const budget = 25;
    expect(await cold()).toBeLessThanOrEqual(budget);
    for (const { id } of sections) expect(await cold({ sectionId: id }), id).toBeLessThanOrEqual(budget);
    for (const c of categories.filter((x) => x.sectionId)) expect(await cold({ sectionId: c.sectionId!, categoryId: c.id, withSubcategories: true }), c.slug).toBeLessThanOrEqual(budget);
  });

  it("knows the top categories with products per section", async () => {
    for (const { id } of sections) expect([...(await source.sectionRoots(id))].sort()).toEqual(sectionRootsOf(series, categories, id).sort());
  });

  it("searches the index exactly like the whole catalog", async () => {
    const docs = await source.searchDocs();
    expect(docs).toEqual(searchDocsOf(series, categories));
    expect(await source.searchDocs("doors")).toEqual(docs.filter((doc) => doc.sectionId === "doors"));
    const names = categoryNamesOf(new CategoryTree(categories));
    for (const query of ["ламинат дъб", "врата", "grohe", "бяла плочка 60", "kahrs", "душ система", "xx-не-съществува"]) {
      expect(searchDocs(docs, query).map((hit) => [hit.doc.slug, hit.score]), query).toEqual(searchSeries(series, query, names).map((hit) => [hit.series.slug, hit.score]));
    }
    for (const sample of [series[10], series[3000], series.find((s) => s.variants.length > 3)!]) {
      const code = sample.variants.at(-1)!.code;
      const expected = exactProduct(series, code);
      const found = exactDoc(docs, code);
      expect(found && { slug: found.slug, id: found.variantId }).toEqual(expected && { slug: expected.series.slug, id: expected.variant.id });
    }
    expect(exactDoc(docs, "ламинат")).toBeUndefined();
  });
});

describe("agent catalog index in shards", () => {
  const origin = "https://staging.example.test";
  const published = emptySiteData();
  const snapshot = catalogSnapshot(catalogIndexItems(categories, series, published, origin));
  const indexFiles = buildAgentIndexShards(categories, series, published, origin);
  const indexReads: string[] = [];
  const respond = createShardedAgentIndex(async (name) => {
    indexReads.push(name);
    return indexFiles.get(name) ?? null;
  });
  const cursorOf = (body: string) => (JSON.parse(body) as { nextCursor: string | null }).nextCursor;

  it("looks up an exact row by either identity and uses only the requested price view", async () => {
    const files = new Map([...indexFiles, ...buildAgentIndexShards(categories, series, published, origin, "2026-01-01")]);
    const reads: string[] = [];
    const read = async (name: string) => { reads.push(name); return files.get(name) ?? null; };
    const plain = createShardedCatalogLookup(read);
    const priced = createShardedCatalogLookup(read, true);
    const item = snapshot.items.find(({ legacyElem }) => legacyElem !== null)!;
    const expected = catalogIndexItems(categories, series, published, origin, "2026-01-01").find(({ code }) => code === item.code);
    expect(await plain({ code: item.code }, origin)).toEqual(item);
    expect(reads).toEqual(["agent-index/meta.json", expect.stringMatching(/^agent-index\/p\d+\.json$/)]);
    reads.length = 0;
    expect(await priced({ legacyElem: item.legacyElem! }, origin)).toEqual(expected);
    expect(reads).toEqual(["agent-index-priced/meta.json", expect.stringMatching(/^agent-index\/elem-\d+\.json$/),
      expect.stringMatching(/^agent-index-priced\/p\d+\.json$/)]);
    expect(await priced({ code: "__missing__" }, origin)).toBeNull();
    expect(await priced({ code: item.code }, "https://other.invalid")).toBe("not_configured");
    expect(await createShardedAgentIndex(read, true)(origin, { limit: null }))
      .toEqual(catalogIndexResponse(catalogSnapshot(catalogIndexItems(categories, series, published, origin, "2026-01-01")), { limit: null }));
  });

  it("returns the same bytes and ETag as the whole index", async () => {
    const queries: CatalogQuery[] = [{ limit: null }, { limit: 1, cursor: null }, { limit: 100, cursor: null }, { limit: AGENT_INDEX_PAGE, cursor: null }, { limit: 1000, cursor: null }];
    for (const query of queries) expect(await respond(origin, query), JSON.stringify(query)).toEqual(catalogIndexResponse(snapshot, query));
  });

  it("walks every page with the same cursors", async () => {
    let cursor: string | null = null;
    let seen = 0;
    for (const limit of [999, 1, 250, 251, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000, 1000]) {
      const query: CatalogQuery = { limit, cursor };
      const expected = catalogIndexResponse(snapshot, query);
      const got = await respond(origin, query);
      expect(got).toEqual(expected);
      if ("error" in got) throw new Error("unexpected error");
      seen += (JSON.parse(got.body) as { items: unknown[] }).items.length;
      cursor = cursorOf(got.body);
      if (!cursor) break;
    }
    expect(seen).toBe(snapshot.total);
  });

  it("reads only the pages a request covers", async () => {
    await respond(origin, { limit: 1, cursor: null });
    indexReads.length = 0;
    await respond(origin, { limit: 300, cursor: null });
    expect(indexReads.sort()).toEqual(["agent-index/p0.json", "agent-index/p1.json"]);
  });

  it("rejects bad, expired and final cursors like the whole index", async () => {
    const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
    const last = snapshot.items.at(-1)!.code;
    for (const cursor of ["!!", encode("x"), encode([snapshot.revision]), encode(["0".repeat(64), last]), encode([snapshot.revision, "no-such-code"]), encode([snapshot.revision, last]), encode([snapshot.revision, 5])]) {
      const query: CatalogQuery = { limit: 10, cursor };
      expect(await respond(origin, query), cursor).toEqual(catalogIndexResponse(snapshot, query));
    }
  });

  it("refuses an origin other than the one it was built for", async () => {
    expect(await respond("https://other.example.test", { limit: null })).toEqual({ error: "not_configured" });
  });

  it("fails when the index was not built", async () => {
    await expect(createShardedAgentIndex(async () => null)(origin, { limit: null })).rejects.toThrow();
  });
});
