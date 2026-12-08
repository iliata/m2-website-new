/** Филтрите на списъка „Запитвания от сайта“ от адреса (?status=…&source=…&from=…&to=…&q=…&p=…). */
import { isInquirySource, isInquiryStatus, type AdminInquiryQuery } from "@/lib/inquiries/admin-list";
import type { InquirySource, InquiryStatus } from "@/lib/inquiries/types";
import { isDay } from "../dates";

export const SITE_PAGE_SIZE = 25;
export const siteInquiriesBase = "/admin/agent/zapitvania";

export type RawParams = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export interface SiteListParams {
  status: InquiryStatus | "all";
  source: InquirySource | "";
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
    status: isInquiryStatus(status) ? status : "all",
    source: isInquirySource(source) ? source : "",
    from: isDay(from) ? from : "",
    to: isDay(to) ? to : "",
    q: one(raw.q).trim().slice(0, 80),
    page: Math.max(1, Math.min(1000, Number.parseInt(one(raw.p), 10) || 1)),
  };
}

export function toSiteQuery(p: SiteListParams): AdminInquiryQuery {
  return {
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
  if (p.from) sp.set("from", p.from);
  if (p.to) sp.set("to", p.to);
  if (p.q) sp.set("q", p.q);
  if (p.page && p.page > 1) sp.set("p", String(p.page));
  const s = sp.toString();
  return s ? `${siteInquiriesBase}?${s}` : siteInquiriesBase;
}

export const hasSiteFilters = (p: SiteListParams) => p.status !== "all" || !!p.source || !!p.from || !!p.to || !!p.q;
