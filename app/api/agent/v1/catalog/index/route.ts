import { serveAgentCatalogIndex } from "@/lib/catalog/agent-index-http";
import { originalTargetHeader, readOriginalTarget } from "@/lib/catalog/agent-index-target";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET(request: Request) {
  return serveAgentCatalogIndex(request, readOriginalTarget(request.headers.get(originalTargetHeader)));
}

export function HEAD() {
  return new Response(null, { status: 405, headers: { Allow: "GET, OPTIONS", "Cache-Control": "no-store" } });
}
