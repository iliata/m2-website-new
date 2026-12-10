import { parseCatalogIdentity } from "./agent-index";

/** undefined means the address belongs to another route. null means a malformed product link. */
export function productLinkIdentity(pathname: string) {
  const legacy = /^\/bg\/item\/([^/]+)(?:\/|$)/.exec(pathname);
  const short = /^\/p\/(c|e)\/([^/]+)\/?$/.exec(pathname);
  if (!legacy && !short) return /^\/(?:bg\/item|p)(?:\/|$)/.test(pathname) ? null : undefined;
  try {
    const code = short?.[1] === "c";
    const segment = decodeURIComponent((legacy?.[1] ?? short?.[2])!);
    const value = legacy ? segment.replace(/\.[a-z][a-z0-9]*$/iu, "") : segment;
    return parseCatalogIdentity(new URLSearchParams([[code ? "code" : "legacyElem", value]]));
  } catch {
    return null;
  }
}
