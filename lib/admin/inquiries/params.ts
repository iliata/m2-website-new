/** Филтрите на списъка от адреса (?status=…&assignee=…). Общи за страницата и за износа в CSV. */
import { sofiaDay } from "../dates";
import type { InquiryQuery, Period } from "../store/types";
import { inquiryStatuses, inquiryTypes, type InquiryStatus, type InquiryType } from "../types";

export const PAGE_SIZE = 50;

export type RawParams = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export interface ListParams {
  status: InquiryStatus | "active" | "all";
  assignee: string;
  type: InquiryType | "";
  period: Period;
  q: string;
  task: "today" | "overdue" | "";
  page: number;
}

export function readParams(raw: RawParams): ListParams {
  const status = one(raw.status);
  const type = one(raw.type);
  const period = one(raw.period);
  const task = one(raw.task);
  return {
    status: status === "all" || inquiryStatuses.includes(status as InquiryStatus) ? (status as ListParams["status"]) : "active",
    assignee: one(raw.assignee).slice(0, 60),
    type: inquiryTypes.includes(type as InquiryType) ? (type as InquiryType) : "",
    period: (["7", "30", "90"] as const).includes(period as "7") ? (period as Period) : "all",
    q: one(raw.q).trim().slice(0, 80),
    task: task === "today" || task === "overdue" ? task : "",
    page: Math.max(1, Math.min(1000, Number.parseInt(one(raw.p), 10) || 1)),
  };
}

/** „me“ се превръща в id на текущия служител */
export function toQuery(p: ListParams, userId: string, now = new Date()): InquiryQuery {
  return {
    status: p.status,
    assignee: p.assignee === "me" ? userId : p.assignee || undefined,
    type: p.type || undefined,
    period: p.period,
    search: p.q || undefined,
    task: p.task || undefined,
    today: sofiaDay(now),
    now: now.toISOString(),
    offset: (p.page - 1) * PAGE_SIZE,
    limit: PAGE_SIZE,
  };
}

/** адресът на списъка с тези филтри (без празните) */
export function listHref(p: Partial<ListParams>, base = "/admin/zapitvania"): string {
  const sp = new URLSearchParams();
  if (p.status && p.status !== "active") sp.set("status", p.status);
  if (p.assignee) sp.set("assignee", p.assignee);
  if (p.type) sp.set("type", p.type);
  if (p.period && p.period !== "all") sp.set("period", p.period);
  if (p.q) sp.set("q", p.q);
  if (p.task) sp.set("task", p.task);
  if (p.page && p.page > 1) sp.set("p", String(p.page));
  const s = sp.toString();
  return s ? `${base}?${s}` : base;
}

export const hasFilters = (p: ListParams) => p.status !== "active" || !!p.assignee || !!p.type || p.period !== "all" || !!p.q || !!p.task;
