import assert from "node:assert/strict";
import { signAgentRequest, type AgentKey } from "../lib/agent-auth/signing";
import type { AgentCatalogItem } from "../lib/catalog/agent-index";
import { agentCatalogIndexPath, agentCatalogProductPath } from "../lib/catalog/agent-index-http";

const origin = process.env.BASE_URL ?? "http://127.0.0.1:3250";
if (!/^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?$/.test(origin)) throw new Error("Use a local server with synthetic keys.");
const key = (prefix: string): AgentKey => ({
  id: process.env[`M2_AGENT_${prefix}_KEY_ID`] ?? "",
  secret: process.env[`M2_AGENT_${prefix}_SECRET`] ?? "",
});
const started = Math.floor(Date.now() / 1000);
let offset = 0;
const signed = (target: string, by = key("PULL")) =>
  signAgentRequest({ method: "GET", path: target, body: new Uint8Array() }, by, started - offset++);
const send = (target: string, headers?: HeadersInit) => fetch(origin + target, { headers, redirect: "manual" });

async function main() {
  const index = await send(agentCatalogIndexPath, signed(agentCatalogIndexPath));
  assert.equal(index.status, 200);
  const { items }: { items: AgentCatalogItem[] } = await index.json();
  const sample = items.find(({ legacyElem }) => legacyElem === "3");
  assert.ok(sample && sample.visibility === "public" && sample.canonicalUrl.includes("?tsvyat="));
  const { pathname, search } = new URL(sample.canonicalUrl);
  const target = pathname + search;
  assert.equal((await send(target)).status, 200);
  for (const link of [
    "/bg/item/3/balterio-vitality-jumbo-aqua-4v-8mm-oak-urban-jum00426apl.htm",
    "/bg/item/3/another-slug.php?old=1", "/bg/item/3/%D0%B4%D1%8A%D0%B1/detail/", "/bg/item/3/", "/bg/item/3.html",
    `/p/c/${encodeURIComponent(sample.code)}`, "/p/e/3", "/p/e/3/",
  ]) {
    const redirect = await send(link);
    assert.equal(redirect.status, 301, link);
    const location = new URL(redirect.headers.get("location") ?? "", origin);
    assert.equal(location.origin, origin);
    assert.equal(location.pathname + location.search, target);
  }
  for (const link of ["/bg/item/999999999/unknown/", "/p/e/999999999", "/p/c/NO-SUCH-PRODUCT"]) {
    const missing = await send(link);
    assert.equal(missing.status, 404, link);
    assert.equal(missing.headers.get("location"), null);
    assert.match(await missing.text(), /Тази страница/);
  }
  assert.equal((await send("/produkti/")).status, 308);

  const code = `${agentCatalogProductPath}?code=${encodeURIComponent(sample.code)}`;
  const elem = `${agentCatalogProductPath}?legacyElem=3`;
  const signature = signed(code);
  for (const [path, headers] of [[code, signature], [elem, signed(elem)]] as const) {
    const reply = await send(path, headers);
    assert.equal(reply.status, 200);
    assert.deepEqual(await reply.json(), sample);
    assert.ok(reply.headers.get("etag"));
  }
  for (const [headers, expected] of [[{}, "missing_signature"], [signature, "replayed"],
    [signed(code, key("PUSH")), "invalid_signature"], [signed(elem), "invalid_signature"]] as const) {
    const reply = await send(code, headers);
    assert.equal(reply.status, 401);
    assert.equal((await reply.json()).error, expected);
  }
  const absent = `${agentCatalogProductPath}?legacyElem=999999999`;
  const missing = await send(absent, signed(absent));
  assert.equal(missing.status, 404);
  assert.equal((await missing.json()).error, "not_found");
  const enabled = process.env.M2_AGENT_CATALOG_PUBLIC_PRICE === "1";
  const fields = ["canonicalUrl", "categoryPath", "code", "legacyElem", "name", "series", "visibility"];
  if (enabled) fields.push("publicPrice");
  fields.sort();
  for (const item of items) {
    assert.deepEqual(Object.keys(item).sort(), fields);
    if (item.publicPrice) {
      assert.deepEqual(Object.keys(item.publicPrice).sort(), item.publicPrice.unit === undefined ? ["amount", "currency"] : ["amount", "currency", "unit"]);
    }
  }
  assert.equal(items.some((item) => item.publicPrice != null), enabled);
  console.log(`PASS: eight one-hop redirects, branded 404s, signed lookup, replay and push rejection. ${items.length} catalog rows, public prices ${enabled ? "enabled" : "disabled"}.`);
}

main().catch((error: unknown) => { console.error(error); process.exitCode = 1; });
