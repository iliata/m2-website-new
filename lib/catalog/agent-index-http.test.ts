import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryReplayStore, type ReplayStore } from "@/lib/agent-auth/replay";
import { signAgentRequest, type AcceptedAgentSecrets } from "@/lib/agent-auth/signing";
import { createMemoryRateLimiter, type RateLimiter } from "@/lib/inquiries/rate-limit";
import type { AgentCatalogItem } from "@/lib/catalog/agent-index";
import { seriesHref, CategoryTree } from "@/lib/catalog/routes";
import { emptySiteData } from "@/lib/catalog/site-fields";
import type { Category, Series, Variant } from "@/lib/catalog/types";
import { createCatalogIndexCache, invalidateAgentCatalogIndex, type CatalogIndexCache } from "./agent-index-cache";
import { agentCatalogIndexPath, agentCatalogProductPath, serveAgentCatalogIndex, type AgentCatalogDeps } from "./agent-index-http";
import { productLinkIdentity } from "./product-links";

const source = vi.hoisted(() => ({ categories: vi.fn(), listSeries: vi.fn(), siteData: vi.fn() }));
vi.mock("@/lib/catalog", () => ({
  sourceCatalog: { categories: source.categories, listSeries: source.listSeries },
  catalog: { siteData: source.siteData, categories: source.categories, getSeries: async (slug: string) =>
    (await source.listSeries()).find((series: Series) => series.slug === slug) },
}));
vi.mock("@/components/catalog/SeriesView", () => ({ SeriesView: vi.fn() }));
vi.mock("@/lib/catalog/visualizer", () => ({}));
vi.mock("@/lib/catalog/related-source", () => ({}));
vi.mock("@/lib/inquiry", () => ({}));

const categories: Category[] = JSON.parse(readFileSync("data/categories.json", "utf8"));
const series: Series[] = JSON.parse(readFileSync("data/catalog.json", "utf8")).series;
const origin = "http://127.0.0.1:3080";
const endpoint = agentCatalogIndexPath;
const now = 1_800_000_000;
const pull = { id: "fake-pull", secret: "synthetic-pull-secret" };
const push = { id: "fake-push", secret: "synthetic-push-secret" };
const empty = new Uint8Array();

let secrets: () => AcceptedAgentSecrets;
let configuredOrigin: string | undefined;
let replay: ReplayStore;
let limiter: RateLimiter;
let snapshot: CatalogIndexCache;
let refreshes: number;
let tick: number;

const deps = (): AgentCatalogDeps => ({ secrets, replay, limiter, now: () => new Date(now * 1000), origin: () => configuredOrigin, snapshot });
const GET = (request: Request) => serveAgentCatalogIndex(request, deps());

function request(path = endpoint, options: { signed?: string; key?: typeof pull; time?: number;
  headers?: Record<string, string>; body?: Uint8Array; unsigned?: boolean } = {}) {
  const headers = options.unsigned ? {} : signAgentRequest({
    method: "GET", path: options.signed ?? path, body: options.body ?? empty,
    // всяка заявка е с друго време: еднакъв подпис в същата секунда е повторение
  }, options.key ?? pull, options.time ?? now - tick++);
  return new Request(origin + path, { headers: { ...headers, ...options.headers } });
}

function sampleVariant(code: string, slug: string, visibility?: Variant["visibility"]): Variant {
  return { ...series[0].variants[0], id: code, code, slug, visibility, colorName: slug, sourceUrl: undefined,
    price: { amount: 114, currency: "EUR" }, oldPrice: null, availability: "in_stock" };
}

function useSynthetic() {
  const parent = categories.find((category) => category.slug === "laminat")!;
  const child = { ...parent, slug: "nested", id: "test-category", parentId: parent.id };
  source.categories.mockResolvedValue([...categories, child]);
  const base = { ...series[0], id: "test-series", name: "Synthetic showroom collection", categoryId: child.id };
  source.listSeries.mockResolvedValue([{
    ...base,
    variants: [
      { ...sampleVariant("001", "was-default"), legacyItemId: 31 },
      sampleVariant("002", "current"),
      sampleVariant("003", "archived", "archived"),
    ],
  }, { ...base, id: "hidden-series", slug: "hidden-series", variants: [sampleVariant("004", "unlisted")] }]);
  source.siteData.mockResolvedValue({ ...emptySiteData(), series: {
    "test-series": { codes: ["001", "002", "003"], fields: { variants: { "001": { hidden: true } } } },
    "hidden-series": { codes: ["004"], fields: { visible: false } },
  } });
}

const blank = emptySiteData();

beforeEach(() => {
  secrets = () => ({ pull: [pull], push: [push] });
  configuredOrigin = origin;
  replay = createMemoryReplayStore();
  limiter = createMemoryRateLimiter({ limit: 1000, windowMs: 60_000 });
  refreshes = 0;
  tick = 0;
  snapshot = createCatalogIndexCache({
    load: async () => ({ categories: await source.categories(), series: await source.listSeries(), published: await source.siteData() }),
    refresh: () => void (refreshes += 1),
  });
  source.categories.mockResolvedValue(categories);
  source.listSeries.mockResolvedValue(series);
  source.siteData.mockResolvedValue(blank);
});
afterEach(() => {
  vi.clearAllMocks();
});

describe("signed catalog index", () => {
  it("looks up the exact same row by code or legacy elem after authentication", async () => {
    const listing = await GET(request());
    const { items } = await listing.json() as { items: AgentCatalogItem[] };
    const item = items.find(({ legacyElem }) => legacyElem !== null)!;
    const byCode = `${agentCatalogProductPath}?code=${encodeURIComponent(item.code)}`;
    const byElem = `${agentCatalogProductPath}?legacyElem=${item.legacyElem}`;
    const signed = request(byCode);
    for (const target of [signed.clone(), request(byElem)]) {
      const response = await GET(target);
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual(item);
      const conditional = await GET(request(byElem, { headers: { "If-None-Match": response.headers.get("etag")! } }));
      expect(conditional.status).toBe(304);
    }
    for (const [req, code] of [
      [signed, "replayed"],
      [request(byCode, { unsigned: true }), "missing_signature"],
      [request(byCode, { key: push }), "invalid_signature"],
      [request(byElem, { signed: byCode }), "invalid_signature"],
    ] as const) {
      const reply = await GET(req);
      expect(reply.status).toBe(401);
      expect(await reply.json()).toEqual({ error: code });
    }
    expect((await GET(request(`${byCode}&legacyElem=1`))).status).toBe(400);
    expect((await GET(request(`${agentCatalogProductPath}?legacyElem=999999`))).status).toBe(404);
  });

  it("exports only the current public VAT price and unit when enabled", async () => {
    useSynthetic();
    const rows = await source.listSeries() as Series[];
    const price = { amount: 114, currency: "EUR", unit: "м²", supplierPrice: 42, cost: 33 } as const;
    rows[0].variants[1] = { ...rows[0].variants[1], price, oldPrice: price, secondaryPrice: price };
    const published = await source.siteData();
    published.promotions = [{ id: "p1", code: "002", price: 99.95, startsOn: "2026-01-01", endsOn: "2026-01-01" }];
    const load = snapshot;
    const read = async () => (await (await GET(request())).json() as { items: AgentCatalogItem[] }).items;
    const without = await read();
    expect(without.every((item) => !Object.hasOwn(item, "publicPrice"))).toBe(true);
    snapshot = (origin) => load(origin, "2026-01-01");
    const withPrice = await read();
    expect(withPrice.map(({ publicPrice }) => publicPrice)).toEqual([null, { amount: 99.95, currency: "EUR", unit: "м²" }, null, null]);
    const lookup = await GET(request(`${agentCatalogProductPath}?code=002`));
    expect(await lookup.json()).toEqual(withPrice[1]);
    snapshot = (origin) => load(origin, "2026-01-02");
    expect((await read())[1].publicPrice).toEqual({ amount: 114, currency: "EUR", unit: "м²" });
    snapshot = load;
    expect(await read()).toEqual(without);
  });

  it.each([
    ["/bg/item/31/old.htm", { legacyElem: "31" }],
    ["/bg/item/31/съвсем/друг.json", { legacyElem: "31" }],
    ["/bg/item/31/", { legacyElem: "31" }],
    ["/bg/item/31.html", { legacyElem: "31" }],
    ["/p/e/31", { legacyElem: "31" }],
    ["/p/c/000A%2BB%2FC", { code: "000A+B/C" }],
    ["/bg/item/nope/31", null],
    ["/p/c/%00", null],
    ["/bg/33/page.htm", undefined],
  ])("recognizes the product identity in %s", (path, identity) => {
    expect(productLinkIdentity(path)).toEqual(identity);
  });

  it("the signature covers the target exactly as sent, escape spelling included", async () => {
    const original = `${endpoint}?limit=%32`;
    const normalized = `${endpoint}?limit=2`;
    expect((await GET(request(normalized, { signed: original }))).status).toBe(401);
    expect((await GET(request(original, { signed: normalized }))).status).toBe(401);
    expect((await GET(request(original))).status).toBe(200);
  });

  it("returns each temporary catalog variant once, allowing only the documented keys", async () => {
    const response = await GET(request());
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("private, no-cache");
    const { items, total, nextCursor } = await response.json() as { items: AgentCatalogItem[]; total: number; nextCursor: null };
    const codes = series.flatMap(({ variants }) => variants.map(({ code }) => code)).sort();
    expect(total).toBe(codes.length);
    expect(nextCursor).toBeNull();
    expect(items.map(({ code }) => code)).toEqual(codes);
    expect(new Set(items.map(({ canonicalUrl }) => canonicalUrl)).size).toBe(total);
    for (const item of items) {
      expect(Object.keys(item).sort()).toEqual(["canonicalUrl", "categoryPath", "code", "legacyElem", "name", "series", "visibility"]);
      // старото id е низ от цифри, както при запитванията (legacyElem), не число
      if (!item.name || !item.series || !item.categoryPath.length || item.visibility !== "public"
        || !item.canonicalUrl.startsWith(origin + "/")
        // продуктите Barański от набора на конфигуратора (кодове BAR-…) нямат номер от стария сайт (решение № 125)
        || (item.legacyElem === null ? !item.code.startsWith("BAR-") : typeof item.legacyElem !== "string" || !/^[1-9][0-9]*$/.test(item.legacyElem))) {
        throw new Error("Missing required catalog data");
      }
    }
  });

  it("matches the page canonical helper across sections and the existing variant URLs", async () => {
    const { generateMetadata } = await import("@/app/[section]/[category]/[series]/page");
    const { items } = await (await GET(request())).json() as { items: AgentCatalogItem[] };
    const byCode = new Map(items.map((item) => [item.code, item]));
    const tree = new CategoryTree(categories);
    for (const section of new Set(series.map(({ sectionId }) => sectionId))) {
      const sample = series.find((item) => item.sectionId === section && item.variants.length > 1)
        ?? series.find((item) => item.sectionId === section)!;
      const [leading, secondary] = sample.variants;
      const [sectionSlug, category] = seriesHref(sample, tree).slice(1).split("/");
      const metadata = await generateMetadata({
        params: Promise.resolve({ section: sectionSlug, category, series: sample.slug }),
        searchParams: Promise.resolve({ tsvyat: secondary?.slug }),
      });
      expect(byCode.get(leading.code)?.canonicalUrl).toBe(origin + metadata.alternates?.canonical);
      if (secondary) expect(byCode.get(secondary.code)?.canonicalUrl).toBe(origin + seriesHref(sample, tree, secondary));
    }
  });

  it.each([
    ["missing_signature", request.bind(null, endpoint, { unsigned: true })],
    ["stale_timestamp", request.bind(null, endpoint, { time: now - 301 })],
    ["future_timestamp", request.bind(null, endpoint, { time: now + 301 })],
    ["malformed_timestamp", request.bind(null, endpoint, { headers: { "X-Timestamp": "invalid" } })],
    // ключът за изпращане тук не важи: същият отговор като за грешен подпис
    ["invalid_signature", request.bind(null, endpoint, { key: push })],
    ["invalid_signature", request.bind(null, endpoint, { key: { id: "unknown-key", secret: pull.secret } })],
    ["invalid_signature", request.bind(null, endpoint, { key: { id: pull.id, secret: push.secret } })],
    ["invalid_signature", request.bind(null, endpoint, { signed: endpoint + "/other" })],
    ["invalid_signature", request.bind(null, `${endpoint}?limit=2`, { signed: `${endpoint}?limit=1` })],
    ["invalid_signature", request.bind(null, `${endpoint}?limit=%31`, { signed: `${endpoint}?limit=1` })],
    ["invalid_signature", request.bind(null, `${endpoint}?limit=2.rsc`, { signed: `${endpoint}?limit=2` })],
    ["invalid_signature", request.bind(null, `${endpoint}?`, { signed: endpoint })],
    ["invalid_signature", request.bind(null, endpoint, { body: new Uint8Array([9]) })],
    ["invalid_signature", request.bind(null, endpoint, { headers: { "Content-Length": "1" } })],
  ])("rejects authentication failure with the contract code %s", async (code, make) => {
    const response = await GET(make());
    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({ error: code });
    expect(source.listSeries).not.toHaveBeenCalled();
  });

  it("the same signed request is accepted once: the second time is 401 replayed", async () => {
    const headers = signAgentRequest({ method: "GET", path: endpoint, body: empty }, pull, now);
    const send = () => GET(new Request(origin + endpoint, { headers }));
    expect((await send()).status).toBe(200);
    const again = await send();
    expect(again.status).toBe(401);
    expect(await again.json()).toEqual({ error: "replayed" });
    // и условната заявка със същия подпис не минава
    const conditional = await GET(new Request(origin + endpoint, { headers: { ...headers, "If-None-Match": "*" } }));
    expect(await conditional.json()).toEqual({ error: "replayed" });
    // нов подпис (следващата секунда) минава
    expect((await GET(request(endpoint, { time: now + 1 }))).status).toBe(200);
  });

  it("shares the rate limit of the agent endpoints: 429 rate_limited with Retry-After", async () => {
    limiter = createMemoryRateLimiter({ limit: 2, windowMs: 60_000 });
    expect((await GET(request())).status).toBe(200);
    expect((await GET(request(endpoint, { unsigned: true }))).status).toBe(401);
    const third = await GET(request());
    expect(third.status).toBe(429);
    expect(Number(third.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(await third.json()).toEqual({ error: "rate_limited" });
  });

  it("fails closed when the key configuration is incomplete", async () => {
    secrets = () => {
      throw new Error("synthetic: no keys");
    };
    const response = await GET(request());
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "not_configured" });
    expect(source.listSeries).not.toHaveBeenCalled();
  });

  it.each([origin + "/unexpected", undefined, "", "ftp://127.0.0.1", "not a url"])("fails closed without a single canonical origin (%s)", async (value) => {
    configuredOrigin = value;
    const response = await GET(request());
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "not_configured" });
  });

  it("an unreadable catalog or a duplicate code is 503 storage_unavailable, with no details", async () => {
    source.listSeries.mockRejectedValue(new Error("synthetic: D:/secret/path"));
    const unreadable = await GET(request());
    expect(unreadable.status).toBe(503);
    expect(await unreadable.text()).toBe(JSON.stringify({ error: "storage_unavailable" }));
    useSynthetic();
    const [first] = await source.listSeries() as Series[];
    source.listSeries.mockResolvedValue([first, { ...first, id: "copy" }]);
    expect(await (await GET(request())).json()).toEqual({ error: "storage_unavailable" });
  });

  it("rejects HEAD and writes", async () => {
    for (const method of ["HEAD", "POST", "DELETE"]) {
      const response = await GET(new Request(origin + endpoint, { method }));
      expect(response.status).toBe(405);
      expect(response.headers.get("allow")).toBe("GET");
      expect(await response.json()).toEqual({ error: "method_not_allowed" });
    }
  });

  it("keeps hidden and archived variants with the right URLs; an unknown legacy id is null", async () => {
    useSynthetic();
    const { items } = await (await GET(request())).json() as { items: AgentCatalogItem[] };
    expect(items.map(({ code, legacyElem, visibility }) => [code, legacyElem, visibility])).toEqual([
      ["001", "31", "hidden"], ["002", null, "public"], ["003", null, "archived"], ["004", null, "hidden"],
    ]);
    expect(items[0].canonicalUrl).toContain("?tsvyat=was-default");
    expect(items[1].canonicalUrl).not.toContain("?");
    expect(items[2].canonicalUrl).toContain("?tsvyat=archived");
    expect(items[1].categoryPath).toEqual(["laminat", "nested"]);
    expect(Object.keys(items[1]).sort()).toEqual(["canonicalUrl", "categoryPath", "code", "legacyElem", "name", "series", "visibility"]);
  });

  it("requires authentication for a 304 and changes the tag when exported data changes", async () => {
    useSynthetic();
    const initial = await GET(request());
    const etag = initial.headers.get("etag")!;
    expect(etag).toMatch(/^W\/"[0-9a-f]{64}"$/);
    const conditional = { headers: { "If-None-Match": `"old", ${etag.slice(2)}` } };
    const unchanged = await GET(request(endpoint, conditional));
    expect(unchanged.status).toBe(304);
    expect(unchanged.headers.get("etag")).toBe(etag);
    expect(await unchanged.text()).toBe("");
    expect((await GET(request(endpoint, { ...conditional, unsigned: true }))).status).toBe(401);
    const snapshot = await source.listSeries() as Series[];
    source.listSeries.mockResolvedValue([{ ...snapshot[0], priceFrom: null, variants: snapshot[0].variants.map((v) =>
      ({ ...v, price: null, availability: "unknown" })) }, snapshot[1]]);
    expect((await GET(request(endpoint, conditional))).status).toBe(304);
    source.listSeries.mockResolvedValue([{ ...snapshot[0], name: "Changed web series name" }, snapshot[1]]);
    const changed = await GET(request(endpoint, conditional));
    expect(changed.status).toBe(200);
    expect(changed.headers.get("etag")).not.toBe(etag);
  });

  it("chains stable code-ordered pages and rejects a cursor from a different snapshot", async () => {
    useSynthetic();
    const first = `${endpoint}?limit=%32`;
    const pageOne = await (await GET(request(first))).json() as { items: AgentCatalogItem[]; nextCursor: string };
    const second = `${endpoint}?cursor=${pageOne.nextCursor}&limit=2`;
    const pageTwo = await (await GET(request(second))).json() as { items: AgentCatalogItem[]; nextCursor: null };
    expect([...pageOne.items, ...pageTwo.items].map(({ code }) => code)).toEqual(["001", "002", "003", "004"]);
    expect(pageTwo.nextCursor).toBeNull();
    source.siteData.mockResolvedValue(emptySiteData());
    const changed = await GET(request(second));
    expect(changed.status).toBe(400);
    expect(await changed.json()).toEqual({ error: "bad_request", fields: { cursor: "expired" } });
    const garbled = await GET(request(`${endpoint}?cursor=AAAA&limit=2`));
    expect(await garbled.json()).toEqual({ error: "bad_request", fields: { cursor: "invalid" } });
    for (const query of ["limit=2&limit=3", "limit=0", "limit=1001", "cursor=abc", "other=1"]) {
      const bad = await GET(request(`${endpoint}?${query}`));
      expect(bad.status).toBe(400);
      expect(await bad.json()).toEqual({ error: "bad_request", fields: { query: "invalid" } });
    }
  });

  it("computes the index once and reuses it until the catalog is published again", async () => {
    useSynthetic();
    const build = vi.spyOn(JSON, "stringify");
    const isFull = (value: unknown) => typeof value === "object" && value !== null && (value as { nextCursor?: unknown }).nextCursor === null
      && Array.isArray((value as { items?: unknown }).items) && (value as { total?: number }).total === 4;
    const fullBuilds = () => build.mock.calls.filter(([value]) => isFull(value)).length;
    const first = await GET(request());
    const etag = first.headers.get("etag");
    expect(fullBuilds()).toBe(1);
    for (let i = 0; i < 3; i++) expect((await GET(request())).headers.get("etag")).toBe(etag);
    expect((await GET(request(`${endpoint}?limit=2`))).status).toBe(200);
    expect(fullBuilds()).toBe(1);
    expect(refreshes).toBe(0);
    // „Публикувай“ в панела: същата кука, която зарежда наново страниците
    const [one, two] = await source.listSeries() as Series[];
    source.listSeries.mockResolvedValue([{ ...one, name: "Published web series name" }, two]);
    invalidateAgentCatalogIndex();
    const after = await GET(request());
    expect(after.status).toBe(200);
    expect(after.headers.get("etag")).not.toBe(etag);
    expect(refreshes).toBe(1);
    expect(fullBuilds()).toBe(2);
    expect((await GET(request(endpoint, { headers: { "If-None-Match": after.headers.get("etag")! } }))).status).toBe(304);
    expect(fullBuilds()).toBe(2);
    build.mockRestore();
  });
});
