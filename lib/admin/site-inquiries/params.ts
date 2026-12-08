/** Филтрите на списъка „Запитвания“ от адреса (?status=…&source=…&otgovornik=…&prosrocheni=1&from=…&to=…&q=…&p=…). */
import { isInquirySource, isInquiryStatus, type AdminInquiryQuery } from "@/lib/inquiries/admin-list";
import type { InquirySource, InquiryStatus } from "@/lib/inquiries/types";
import { isDay } from "../dates";

export const SITE_PAGE_SIZE = 25;
export const siteInquiriesBase = "/admin/agent/zapitvania";

export type RawParams = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export interface SiteListParams {
  status: InquiryStatus | "active" | "all";
  source: InquirySource | "";
  /** id на служител, "me" (моите), "none" (без отговорник) или празно */
  assignee: string;
  /** само просрочените */
  overdue: boolean;
  /** ГГГГ-ММ-ДД по софийско време или празно */
  from: string;
  to: string;
  q: string;
  page: number;
}

export function readSiteParams(raw: RawParams): SiteListParams {
  const status = one(raw.status);
  const source = one(raw.source);
  const from = one(raw.from);
  const to = one(raw.to);
  return {
    status: isInquiryStatus(status) || status === "active" ? status : "all",
    assignee: /^[a-z0-9-]{1,40}$/i.test(one(raw.otgovornik)) ? one(raw.otgovornik) : "",
    overdue: one(raw.prosrocheni) === "1",
    source: isInquirySource(source) ? source : "",
    from: isDay(from) ? from : "",
    to: isDay(to) ? to : "",
    q: one(raw.q).trim().slice(0, 80),
    page: Math.max(1, Math.min(1000, Number.parseInt(one(raw.p), 10) || 1)),
  };
}

/** `me` става id на влезлия служител; „сега“ и прагът се подават отвън, за да не зависи списъкът от часовника на хранилището */
export function toSiteQuery(p: SiteListParams, ctx: { userId: string; now: Date; hours: number }): AdminInquiryQuery {
  return {
    assignee: p.assignee === "me" ? ctx.userId : p.assignee || undefined,
    overdue: p.overdue ? { now: ctx.now.toISOString(), hours: ctx.hours } : undefined,
    status: p.status,
    source: p.source || undefined,
    from: p.from || undefined,
    to: p.to || undefined,
    search: p.q || undefined,
    offset: (p.page - 1) * SITE_PAGE_SIZE,
    limit: SITE_PAGE_SIZE,
  };
}

/** адресът на списъка с тези филтри (без празните) */
export function siteListHref(p: Partial<SiteListParams>): string {
  const sp = new URLSearchParams();
  if (p.status && p.status !== "all") sp.set("status", p.status);
  if (p.source) sp.set("source", p.source);
  if (p.assignee) sp.set("otgovornik", p.assignee);
  if (p.overdue) sp.set("prosrocheni", "1");
  if (p.from) sp.set("from", p.from);
  if (p.to) sp.set("to", p.to);
  if (p.q) sp.set("q", p.q);
  if (p.page && p.page > 1) sp.set("p", String(p.page));
  const s = sp.toString();
  return s ? `${siteInquiriesBase}?${s}` : siteInquiriesBase;
}

export const hasSiteFilters = (p: SiteListParams) => p.status !== "all" || !!p.source || !!p.assignee || p.overdue || !!p.from || !!p.to || !!p.q;
