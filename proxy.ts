/**
 * 301 от старите адреси на m2-bg.com (решение 13, Фаза 3). Списъкът е data/redirects.json (`npm run redirects`).
 * Пренасочват се само адресите, чиито нови страници вече ги има (lib/content/redirect-table.ts, READY).
 * Отгоре е публикуваното от панела („Адреси и пренасочвания“, публикува само собственикът): нова цел, записано
 * решение без цел и пренасочването при смяна на адреса на статия (`/blog/стар` → `/blog/нов`).
 */
import { type NextRequest, NextResponse } from "next/server";
import redirects from "@/data/redirects.json";
import { buildRedirectTable, resolveRedirect, type BaseRedirect } from "@/lib/content/redirect-table";
import { createRedirectsReader } from "@/lib/content/redirects-file";
import { agentInquiriesPath, serveAgentInquiries } from "@/lib/inquiries/agent-http";
import { agentHttpDeps } from "@/lib/inquiries/agent-runtime";
import { agentStatusPath, serveAgentStatus } from "@/lib/agent-status/http";
import { agentStatusDeps } from "@/lib/agent-status/runtime";
import { agentCatalogIndexPath, serveAgentCatalogIndex } from "@/lib/catalog/agent-index-http";
import { agentCatalogDeps } from "@/lib/catalog/agent-index-runtime";

const base = redirects as BaseRedirect[];
const readPublished = createRedirectsReader();
let table = buildRedirectTable(base);

export async function proxy(request: NextRequest) {
  // Адресите на агента за запитванията (docs/AGENT_CONTRACT.md §5): обслужват се тук, защото подписът се проверява
  // върху адреса точно както е дошъл, преди Next да го пренареди (next.config.ts, skipProxyUrlNormalize)
  const pathname = request.nextUrl.pathname;
  if (pathname === agentInquiriesPath || pathname.startsWith(`${agentInquiriesPath}/`)) return serveAgentInquiries(request, agentHttpDeps());
  // Състоянието на агента (§5.5): подписано с ключа за изпращане
  if (pathname === agentStatusPath) return serveAgentStatus(request, agentStatusDeps());
  // Каталожният индекс (§5.7): подписан с ключа за теглене, само четене
  if (pathname === agentCatalogIndexPath) return serveAgentCatalogIndex(request, agentCatalogDeps());

  const published = await readPublished();
  if (published.changed) table = buildRedirectTable(base, published.items);
  const to = resolveRedirect(table, request.nextUrl.pathname);
  if (!to) return NextResponse.next();
  return NextResponse.redirect(new URL(to, request.url), 301);
}

export const config = { matcher: ["/bg", "/bg/:path*", "/blog/:path*", "/api/agent/v1/inquiries", "/api/agent/v1/inquiries/:path*", "/api/agent/v1/status", "/api/agent/v1/catalog/index"] };
