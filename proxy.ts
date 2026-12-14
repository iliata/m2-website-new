/**
 * 301 от старите адреси на m2-bg.com (решение 13, Фаза 3) и от махнатите страници „По помещение“ /pomeshtenia
 * (DECISIONS.md № 46, № 54). Списъкът е data/redirects.json (`npm run redirects`).
 * Пренасочват се само адресите, чиито нови страници вече ги има (lib/content/redirect-table.ts, READY).
 * Отгоре е публикуваното от панела („Адреси и пренасочвания“, публикува само собственикът): нова цел, записано
 * решение без цел и пренасочването при смяна на адреса на статия (`/blog/стар` → `/blog/нов`).
 *
 * Списъкът не се внася с `import` (1,4 MB): в Node се чете от диска при първата заявка (lib/content/redirects-base.ts),
 * а в Cloudflare Workers (`M2_CATALOG=shards`) се чете само парчето на този адрес (lib/content/redirect-shards.ts).
 * Там няма публикувано от панела: таблицата е сметната при сборката.
 */
import { type NextRequest, NextResponse } from "next/server";
import { createShardedRedirects } from "@/lib/content/redirect-shards";
import { buildRedirectTable, resolveRedirect, type RedirectTable } from "@/lib/content/redirect-table";
import { baseRedirects } from "@/lib/content/redirects-base";
import { createRedirectsReader } from "@/lib/content/redirects-file";
import { readDataFile, shardMode } from "@/lib/storage/data-files";
import { agentInquiriesPath, serveAgentInquiries } from "@/lib/inquiries/agent-http";
import { agentHttpDeps } from "@/lib/inquiries/agent-runtime";
import { agentStatusPath, serveAgentStatus } from "@/lib/agent-status/http";
import { agentStatusDeps } from "@/lib/agent-status/runtime";
import { agentCatalogIndexPath, agentCatalogProductPath, serveAgentCatalogIndex } from "@/lib/catalog/agent-index-http";
import { agentCatalogDeps, publicProductPath } from "@/lib/catalog/agent-index-runtime";
import { productLinkIdentity } from "@/lib/catalog/product-links";
import { replacedDoorPath } from "@/lib/doors/replaced-links";

const readPublished = createRedirectsReader();
let table: RedirectTable | null = null;
const sharded = createShardedRedirects(readDataFile);

async function redirectFor(pathname: string): Promise<string | null> {
  if (shardMode()) return sharded.resolve(pathname);
  const published = await readPublished();
  if (!table || published.changed) table = buildRedirectTable(baseRedirects(), published.items);
  return resolveRedirect(table, pathname);
}

export async function proxy(request: NextRequest) {
  // Адресите на агента за запитванията (docs/AGENT_CONTRACT.md §5): обслужват се тук, защото подписът се проверява
  // върху адреса точно както е дошъл, преди Next да го пренареди (next.config.ts, skipProxyUrlNormalize)
  const pathname = request.nextUrl.pathname;
  if (pathname === agentInquiriesPath || pathname.startsWith(`${agentInquiriesPath}/`)) return serveAgentInquiries(request, agentHttpDeps());
  // Състоянието на агента (§5.5): подписано с ключа за изпращане
  if (pathname === agentStatusPath) return serveAgentStatus(request, agentStatusDeps());
  // Каталожният индекс (§5.7): подписан с ключа за теглене, само четене
  if (pathname === agentCatalogIndexPath || pathname === agentCatalogProductPath) return serveAgentCatalogIndex(request, agentCatalogDeps());

  const identity = productLinkIdentity(pathname);
  if (identity !== undefined) {
    const found = identity && await publicProductPath(identity, pathname.startsWith("/bg/"));
    // номер на продукт Barański от стария сайт, заменен от данните на портала (решение № 125)
    const target = found || (identity && "legacyElem" in identity ? replacedDoorPath(identity.legacyElem) : null);
    return target ? NextResponse.redirect(new URL(target, request.url), {
      status: 301, headers: { "Cache-Control": "no-cache" },
    }) : NextResponse.next();
  }

  const to = await redirectFor(request.nextUrl.pathname);
  if (!to) return NextResponse.next();
  return NextResponse.redirect(new URL(to, request.url), 301);
}

export const config = { matcher: ["/bg", "/bg/:path*", "/p/:path*", "/blog/:path*", "/pomeshtenia", "/pomeshtenia/:path*", "/api/agent/v1/inquiries", "/api/agent/v1/inquiries/:path*", "/api/agent/v1/status", "/api/agent/v1/catalog/index", "/api/agent/v1/catalog/product"] };
