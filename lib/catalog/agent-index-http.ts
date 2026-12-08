import { loadAgentSecrets } from "@/lib/agent-auth/config";
import { verifyAgentRequest } from "@/lib/agent-auth/signing";
import { catalog, sourceCatalog } from "@/lib/catalog";
import { catalogIndexItems, catalogIndexResponse, matchesCatalogETag, parseCatalogQuery } from "@/lib/catalog/agent-index";
import { agentCatalogIndexPath } from "./agent-index-target";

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

export async function serveAgentCatalogIndex(request: Pick<Request, "method" | "headers">, path: string) {
  if (request.method !== "GET") {
    return new Response(null, { status: 405, headers: { Allow: "GET", "Cache-Control": "no-store" } });
  }
  let secrets;
  try {
    secrets = loadAgentSecrets();
  } catch {
    return error(503, "not_configured");
  }

  // GET is bodyless by contract. Refuse any announced payload without buffering it.
  const length = request.headers.get("content-length");
  if ((length !== null && length !== "0") || request.headers.has("transfer-encoding")) return error(401, "bad_signature");
  const auth = verifyAgentRequest({
    method: request.method, path, headers: request.headers, body: new Uint8Array(),
  }, "pull", secrets, Math.floor(Date.now() / 1000));
  if (!auth.ok) return error(401, auth.error);
  const separator = path.indexOf("?");
  const pathname = separator === -1 ? path : path.slice(0, separator);
  const query = pathname === agentCatalogIndexPath && parseCatalogQuery(new URLSearchParams(separator === -1 ? "" : path.slice(separator + 1)));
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
