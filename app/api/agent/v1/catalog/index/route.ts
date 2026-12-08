import { loadAgentSecrets } from "@/lib/agent-auth/config";
import { verifyAgentRequest } from "@/lib/agent-auth/signing";
import { catalog, sourceCatalog } from "@/lib/catalog";
import { catalogIndexItems, catalogIndexResponse, matchesCatalogETag, parseCatalogQuery } from "@/lib/catalog/agent-index";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const cache = { "Cache-Control": "private, no-cache" };
const error = (status: number, code: string) => Response.json({ error: code }, {
  status, headers: { "Cache-Control": "no-store" },
});

function catalogOrigin(value?: string): string {
  const url = new URL(value ?? "");
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password
    || url.href !== `${url.origin}/`) throw new Error("Invalid catalog origin.");
  return url.origin;
}

export async function GET(request: Request) {
  let secrets;
  try {
    secrets = loadAgentSecrets();
  } catch {
    return error(503, "not_configured");
  }

  // Keep the query as delivered by Next, including escape spelling and parameter order.
  const path = request.url.replace(/^https?:\/\/[^/]+/i, "");
  const auth = verifyAgentRequest({
    method: request.method, path, headers: request.headers, body: new Uint8Array(await request.arrayBuffer()),
  }, "pull", secrets, Math.floor(Date.now() / 1000));
  if (!auth.ok) return error(401, auth.error);
  // Next's Node adapter strips GET bodies. Reject announced bodies instead of treating them as empty.
  const length = request.headers.get("content-length");
  if ((length !== null && length !== "0") || request.headers.has("transfer-encoding")) return error(401, "bad_signature");

  const query = parseCatalogQuery(new URL(request.url).searchParams);
  if (!query) return error(400, "invalid_query");
  let origin;
  try {
    origin = catalogOrigin(process.env.M2_AGENT_CATALOG_ORIGIN);
  } catch {
    return error(503, "not_configured");
  }

  try {
    const [categories, series, published] = await Promise.all([
      sourceCatalog.categories(), sourceCatalog.listSeries(), catalog.siteData(),
    ]);
    const result = catalogIndexResponse(catalogIndexItems(categories, series, published, origin), query);
    if ("error" in result) return error(result.error === "snapshot_changed" ? 409 : 400, result.error);
    const headers = { ...cache, ETag: result.etag };
    if (matchesCatalogETag(request.headers.get("if-none-match"), result.etag)) {
      return new Response(null, { status: 304, headers });
    }
    return new Response(result.body, { headers: { ...headers, "Content-Type": "application/json; charset=utf-8" } });
  } catch {
    return error(503, "catalog_unavailable");
  }
}

// Next automatically maps HEAD to GET unless an explicit handler is present.
export function HEAD() {
  return new Response(null, { status: 405, headers: { Allow: "GET, OPTIONS", "Cache-Control": "no-store" } });
}
