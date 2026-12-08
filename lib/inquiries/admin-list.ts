/**
 * Списъкът на запитванията за панела (R5, M4): филтри, търсене, подредба и „чака твърде дълго“. Чисти функции,
 * без хранилище и без часовник: „сега“ се подава отвън, за да се тества. Файлът за разработка ги вика направо
 * (local-store.ts); в базата същото е една SQL заявка със същата подредба.
 */
import { inquirySources, inquiryStatuses, type Inquiry, type InquirySource, type InquiryStatus } from "./types";

export interface AdminInquiryQuery {
  /** "active" = още се работи по него (не е „Продадено“ и не е „Приключено“) */
  status?: InquiryStatus | "active" | "all";
  source?: InquirySource;
  /** ГГГГ-ММ-ДД по софийско време, включително */
  from?: string;
  to?: string;
  /** име на клиента, телефон или код на продукт */
  search?: string;
  /** id на служител или "none" (без отговорник) */
  assignee?: string;
  /** само просрочените: още „Ново“ след срока за първа реакция; „сега“ и прагът се подават отвън */
  overdue?: { now: string; hours: number };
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

/**
 * Търсене по име (част от него), телефон (поне три цифри), код на продукт (част от кода, без значение на буквите)
 * или номер на запитването (целият `Z-2026-000123` или част от него с поне три знака, например „000123“).
 */
export function matchesAdminSearch(inquiry: Inquiry, raw: string): boolean {
  const q = raw.trim().toLowerCase();
  if (!q) return true;
  if (q.length >= 3 && inquiry.number.toLowerCase().includes(q)) return true;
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
  const overdueAt = query.overdue ? new Date(query.overdue.now) : null;
  return all
    .filter((inquiry) => {
      if (status === "active" ? !isActiveStatus(inquiry.status) : status !== "all" && inquiry.status !== status) return false;
      if (query.assignee === "none" ? !!inquiry.assigneeId : query.assignee ? inquiry.assigneeId !== query.assignee : false) return false;
      if (overdueAt && !isOverdueNew(inquiry, overdueAt, query.overdue!.hours)) return false;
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

/**
 * ВРЕМЕННО, „да се потвърди от М2“: срокът за първа реакция е **един работен ден** (24 часа, като събота и неделя
 * не се броят). След него запитване, което още е „ново“, се оцветява. Решение на собственика от 2026-12-08.
 */
export const overdueNewHoursDefault = 24;

export function overdueNewHours(env: Readonly<Record<string, string | undefined>> = process.env): number {
  const n = Number(env.M2_INQUIRY_OVERDUE_HOURS);
  return Number.isFinite(n) && n >= 1 && n <= 720 ? n : overdueNewHoursDefault;
}

/** ден от седмицата за ГГГГ-ММ-ДД: 0 = неделя */
const weekday = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay();

/** колко календарни дни има до следващия работен ден след `day` (петък → 3, събота → 2, иначе 1) */
function daysToNextWorkingDay(day: string): number {
  const at = new Date(`${day}T12:00:00Z`);
  let days = 0;
  do {
    at.setUTCDate(at.getUTCDate() + 1);
    days++;
  } while (weekday(at.toISOString().slice(0, 10)) === 0 || weekday(at.toISOString().slice(0, 10)) === 6);
  return days;
}

/**
 * Докога трябва да има първа реакция (в милисекунди): получаването плюс прага, като събота и неделя не се броят.
 * При праг 24 часа това е същият час в следващия работен ден: получено в петък в 15:00 → понеделник в 15:00;
 * в събота или неделя → понеделник по същото време. Денят е по софийско време. Празниците още не се броят.
 */
export function responseDueAt(createdAt: string, hours = overdueNewHoursDefault): number {
  const skipped = daysToNextWorkingDay(sofiaDay(createdAt)) - 1;
  return Date.parse(createdAt) + (hours + skipped * 24) * 3_600_000;
}

/** Още „ново“ и срокът за първа реакция е минал */
export function isOverdueNew(inquiry: Pick<Inquiry, "status" | "createdAt">, now: Date, hours = overdueNewHoursDefault): boolean {
  return inquiry.status === "new" && now.getTime() > responseDueAt(inquiry.createdAt, hours);
}

const ACTIVE: readonly InquiryStatus[] = ["new", "seen", "claimed", "offer_created"];
export const isActiveStatus = (s: InquiryStatus) => ACTIVE.includes(s);

/* ───────────────────────── Срок за първа реакция ───────────────────────── */

/**
 * Срокът за първа реакция: един работен ден от получаването (`responseDueAt`; същият ВРЕМЕНЕН праг като за „чака
 * твърде дълго“). Първата реакция е първата смяна на статуса след „Ново“, от агента или от служител.
 */
export interface ResponseTarget {
  /** ISO: докога трябва да има реакция */
  dueAt: string;
  /** ISO: кога е реагирано; null → още не е */
  respondedAt: string | null;
  /** met = реагирано в срок; late = реагирано след срока; pending = чака, в срок; overdue = чака, срокът е минал */
  state: "met" | "late" | "pending" | "overdue";
}

export function responseTarget(inquiry: Pick<Inquiry, "createdAt" | "statusHistory">, now: Date, hours = overdueNewHoursDefault): ResponseTarget {
  const due = responseDueAt(inquiry.createdAt, hours);
  const respondedAt = inquiry.statusHistory.find((h) => h.status !== "new")?.at ?? null;
  const state = respondedAt ? (Date.parse(respondedAt) <= due ? "met" : "late") : now.getTime() > due ? "overdue" : "pending";
  return { dueAt: new Date(due).toISOString(), respondedAt, state };
}

/** Възрастта на запитването за показване: минути под един час, часове под два дни, после дни */
export function inquiryAge(createdAt: string, now: Date): { value: number; unit: "minute" | "hour" | "day" } {
  const minutes = Math.max(0, Math.floor((now.getTime() - Date.parse(createdAt)) / 60_000));
  if (minutes < 60) return { value: minutes, unit: "minute" };
  if (minutes < 48 * 60) return { value: Math.floor(minutes / 60), unit: "hour" };
  return { value: Math.floor(minutes / 1440), unit: "day" };
}
