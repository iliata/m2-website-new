import { channel } from "node:diagnostics_channel";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { signAgentRequest } from "@/lib/agent-auth/signing";
import type { AgentCatalogItem } from "@/lib/catalog/agent-index";
import { seriesHref, CategoryTree } from "@/lib/catalog/routes";
import { emptySiteData } from "@/lib/catalog/site-fields";
import type { Category, Series, Variant } from "@/lib/catalog/types";
import { serveAgentCatalogIndex } from "./agent-index-http";
import { agentCatalogIndexPath, originalTargetHeader, readOriginalTarget } from "./agent-index-target";
import { registerAgentCatalogTarget } from "./agent-index-ingress";

const source = vi.hoisted(() => ({ categories: vi.fn(), listSeries: vi.fn(), siteData: vi.fn() }));
vi.mock("@/lib/catalog", () => ({
  sourceCatalog: { categories: source.categories, listSeries: source.listSeries },
  catalog: { siteData: source.siteData, categories: source.categories, getSeries: async (slug: string) =>
    (await source.listSeries()).find((series: Series) => series.slug === slug) },
}));
vi.mock("@/components/catalog/SeriesView", () => ({ SeriesView: vi.fn() }));
vi.mock("@/lib/catalog/visualizer", () => ({}));
vi.mock("@/lib/inquiry", () => ({}));

const categories: Category[] = JSON.parse(readFileSync("data/categories.json", "utf8"));
const series: Series[] = JSON.parse(readFileSync("data/catalog.json", "utf8")).series;
const origin = "http://127.0.0.1:3080";
const endpoint = agentCatalogIndexPath;
const now = 1_800_000_000;
const pull = { id: "fake-pull", secret: "synthetic-pull-secret" };
const push = { id: "fake-push", secret: "synthetic-push-secret" };
const empty = new Uint8Array();

function GET(request: Request) {
  return serveAgentCatalogIndex(request, request.url.slice(origin.length));
}

function request(path = endpoint, options: { signed?: string; key?: typeof pull; time?: number;
  headers?: Record<string, string>; body?: Uint8Array; unsigned?: boolean } = {}) {
  const headers = options.unsigned ? {} : signAgentRequest({
    method: "GET", path: options.signed ?? path, body: options.body ?? empty,
  }, options.key ?? pull, options.time ?? now);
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

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(now * 1000));
  vi.stubEnv("M2_AGENT_PULL_KEY_ID", pull.id);
  vi.stubEnv("M2_AGENT_PULL_SECRET", pull.secret);
  vi.stubEnv("M2_AGENT_PUSH_KEY_ID", push.id);
  vi.stubEnv("M2_AGENT_PUSH_SECRET", push.secret);
  vi.stubEnv("M2_AGENT_CATALOG_ORIGIN", origin);
  source.categories.mockResolvedValue(categories);
  source.listSeries.mockResolvedValue(series);
  source.siteData.mockResolvedValue(emptySiteData());
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("signed catalog index", () => {
  it("uses only the trusted ingress target and preserves escape spelling", async () => {
    const route = await import("@/app/api/agent/v1/catalog/index/route");
    const original = `${endpoint}?limit=%32`;
    const normalized = `${endpoint}?limit=2`;
    expect((await route.GET(request(normalized, { headers: { [originalTargetHeader]: normalized } }))).status).toBe(401);
    registerAgentCatalogTarget();
    const ingress = channel("http.server.request.start");
    const raw = { url: original, headers: { [originalTargetHeader]: normalized } };
    ingress.publish({ request: raw });
    expect(readOriginalTarget(raw.headers[originalTargetHeader])).toBe(original);
    expect(readOriginalTarget(raw.headers[originalTargetHeader].replace("%32", "2"))).toBe("");
    expect((await route.GET(request(normalized, { signed: original, headers: raw.headers }))).status).toBe(200);
    raw.url = endpoint + ".rsc";
    ingress.publish({ request: raw });
    expect(raw.headers).not.toHaveProperty(originalTargetHeader);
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
      expect(Object.keys(item).sort()).toEqual(["canonicalUrl", "categoryPath", "code", "legacyItemId", "name", "series", "visibility"]);
      if (!item.name || !item.series || !item.categoryPath.length || item.visibility !== "public"
        || !item.canonicalUrl.startsWith(origin + "/") || !Number.isSafeInteger(item.legacyItemId)) {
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
    ["missing_header", request.bind(null, endpoint, { unsigned: true })],
    ["stale", request.bind(null, endpoint, { time: now - 301 })],
    ["future", request.bind(null, endpoint, { time: now + 301 })],
    ["malformed_timestamp", request.bind(null, endpoint, { headers: { "X-Timestamp": "invalid" } })],
    ["unknown_key", request.bind(null, endpoint, { key: push })],
    ["bad_signature", request.bind(null, endpoint, { key: { id: pull.id, secret: push.secret } })],
    ["bad_signature", request.bind(null, endpoint, { signed: endpoint + "/other" })],
    ["bad_signature", request.bind(null, `${endpoint}?limit=2`, { signed: `${endpoint}?limit=1` })],
    ["bad_signature", request.bind(null, `${endpoint}?limit=%31`, { signed: `${endpoint}?limit=1` })],
    ["bad_signature", request.bind(null, `${endpoint}?limit=2.rsc`, { signed: `${endpoint}?limit=2` })],
    ["bad_signature", request.bind(null, `${endpoint}?`, { signed: endpoint })],
    ["bad_signature", request.bind(null, endpoint, { body: new Uint8Array([9]) })],
    ["bad_signature", request.bind(null, endpoint, { headers: { "Content-Length": "1" } })],
  ])("rejects authentication failure %s", async (code, make) => {
    const response = await GET(make());
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: code });
    expect(source.listSeries).not.toHaveBeenCalled();
  });

  it("fails closed when the production key configuration is incomplete", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("M2_AGENT_PULL_SECRET", "");
    const response = await GET(request());
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "not_configured" });
    expect(source.listSeries).not.toHaveBeenCalled();
  });

  it("fails closed without a single canonical origin", async () => {
    vi.stubEnv("M2_AGENT_CATALOG_ORIGIN", origin + "/unexpected");
    const response = await GET(request());
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "not_configured" });
  });

  it("rejects HEAD and writes", async () => {
    for (const method of ["HEAD", "POST"]) {
      expect((await GET(new Request(origin + endpoint, { method }))).status).toBe(405);
    }
  });

  it("keeps hidden and archived variants with the right URLs and omits unknown legacy IDs", async () => {
    useSynthetic();
    const { items } = await (await GET(request())).json() as { items: AgentCatalogItem[] };
    expect(items.map(({ code, legacyItemId, visibility }) => [code, legacyItemId, visibility])).toEqual([
      ["001", 31, "hidden"], ["002", undefined, "public"], ["003", undefined, "archived"], ["004", undefined, "hidden"],
    ]);
    expect(items[0].canonicalUrl).toContain("?tsvyat=was-default");
    expect(items[1].canonicalUrl).not.toContain("?");
    expect(items[2].canonicalUrl).toContain("?tsvyat=archived");
    expect(items[1].categoryPath).toEqual(["laminat", "nested"]);
    expect(Object.keys(items[1]).sort()).toEqual(["canonicalUrl", "categoryPath", "code", "name", "series", "visibility"]);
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
    expect(changed.status).toBe(409);
    expect(await changed.json()).toEqual({ error: "snapshot_changed" });
    const bad = await GET(request(`${endpoint}?limit=2&limit=3`));
    expect(bad.status).toBe(400);
    expect(await bad.json()).toEqual({ error: "invalid_query" });
  });
});
