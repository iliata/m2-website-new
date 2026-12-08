/**
 * Списъкът на запитванията за панела (R5, M4): филтри, търсене, подредба и „чака твърде дълго“. Чисти функции,
 * без хранилище и без часовник: „сега“ се подава отвън, за да се тества. Файлът за разработка ги вика направо
 * (local-store.ts); в базата същото е една SQL заявка със същата подредба.
 */
import { inquirySources, inquiryStatuses, type Inquiry, type InquirySource, type InquiryStatus } from "./types";

export interface AdminInquiryQuery {
  status?: InquiryStatus | "all";
  source?: InquirySource;
  /** ГГГГ-ММ-ДД по софийско време, включително */
  from?: string;
  to?: string;
  /** име на клиента, телефон или код на продукт */
  search?: string;
  offset?: number;
  limit?: number;
}

export interface AdminInquiryList {
  /** най-новите първи */
  rows: Inquiry[];
  /** общо съвпадения, преди страницата */
  total: number;
}

export const isInquiryStatus = (v: unknown): v is InquiryStatus => typeof v === "string" && (inquiryStatuses as readonly string[]).includes(v);
export const isInquirySource = (v: unknown): v is InquirySource => typeof v === "string" && (inquirySources as readonly string[]).includes(v);

const dayFmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Sofia", year: "numeric", month: "2-digit", day: "2-digit" });
/** ГГГГ-ММ-ДД в София */
const sofiaDay = (iso: string) => dayFmt.format(new Date(iso));

const digits = (s: string) => s.replace(/\D/g, "");
/** „0885 000 001“ и „+359885000001“ са един и същ номер: сравняват се последните девет цифри */
const national = (s: string) => {
  const d = digits(s);
  return d.startsWith("359") ? d.slice(3) : d.replace(/^0/, "");
};

/** Търсене по име (част от него), телефон (поне три цифри) или код на продукт (част от кода, без значение на буквите) */
export function matchesAdminSearch(inquiry: Inquiry, raw: string): boolean {
  const q = raw.trim().toLowerCase();
  if (!q) return true;
  if (inquiry.customer.name.toLowerCase().includes(q)) return true;
  if (inquiry.items.some((item) => item.productCode?.toLowerCase().includes(q))) return true;
  // телефон: само ако търсеното е номер (цифри, интервали, +, скоби и тирета)
  if (/^[\d\s+()./-]+$/.test(q)) {
    const wanted = national(q);
    if (wanted.length >= 3 && national(inquiry.customer.phone).includes(wanted)) return true;
  }
  return false;
}

/** Филтрите и подредбата: най-новите първи; при еднакъв час по-късно промененият първи */
export function filterAdminInquiries(all: readonly Inquiry[], query: AdminInquiryQuery): Inquiry[] {
  const status = query.status ?? "all";
  return all
    .filter((inquiry) => {
      if (status !== "all" && inquiry.status !== status) return false;
      if (query.source && inquiry.source !== query.source) return false;
      if (query.from || query.to) {
        const day = sofiaDay(inquiry.createdAt);
        if (query.from && day < query.from) return false;
        if (query.to && day > query.to) return false;
      }
      return !query.search || matchesAdminSearch(inquiry, query.search);
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.rev - a.rev);
}

/* ───────────────────────── „Чака твърде дълго“ ───────────────────────── */

/** ВРЕМЕННО, „да се потвърди от М2“: след толкова часа в статус „ново“ запитването се оцветява */
export const overdueNewHoursDefault = 24;

export function overdueNewHours(env: Readonly<Record<string, string | undefined>> = process.env): number {
  const n = Number(env.M2_INQUIRY_OVERDUE_HOURS);
  return Number.isFinite(n) && n >= 1 && n <= 720 ? n : overdueNewHoursDefault;
}

/** Още „ново“ и получено преди повече от прага */
export function isOverdueNew(inquiry: Pick<Inquiry, "status" | "createdAt">, now: Date, hours = overdueNewHoursDefault): boolean {
  return inquiry.status === "new" && now.getTime() - Date.parse(inquiry.createdAt) > hours * 3_600_000;
}

/** Възрастта на запитването за показване: минути под един час, часове под два дни, после дни */
export function inquiryAge(createdAt: string, now: Date): { value: number; unit: "minute" | "hour" | "day" } {
  const minutes = Math.max(0, Math.floor((now.getTime() - Date.parse(createdAt)) / 60_000));
  if (minutes < 60) return { value: minutes, unit: "minute" };
  if (minutes < 48 * 60) return { value: Math.floor(minutes / 60), unit: "hour" };
  return { value: Math.floor(minutes / 1440), unit: "day" };
}
