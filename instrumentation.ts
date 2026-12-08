export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { registerAgentCatalogTarget } = await import("./lib/catalog/agent-index-ingress");
    registerAgentCatalogTarget();
  }
}
