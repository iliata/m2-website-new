import { channel } from "node:diagnostics_channel";
import type { IncomingMessage } from "node:http";
import { agentCatalogIndexPath, originalTargetHeader, sealOriginalTarget } from "./agent-index-target";

function captureTarget(message: unknown) {
  const { request } = message as { request: IncomingMessage };
  const target = request.url;
  // This channel runs before Next parses the URL. Overwrite the reserved header
  // on every Node request so the client can never supply the signed target.
  delete request.headers[originalTargetHeader];
  if (target === agentCatalogIndexPath || target?.startsWith(agentCatalogIndexPath + "?")) {
    request.headers[originalTargetHeader] = sealOriginalTarget(target);
  }
}

export function registerAgentCatalogTarget() {
  const ingress = channel("http.server.request.start");
  ingress.unsubscribe(captureTarget);
  ingress.subscribe(captureTarget);
}
