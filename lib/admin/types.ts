/**
 * Типовете на админ панела (ADMIN_PLAN.md, §3 и §0). Те описват данните така, както ще ги пази истинската база
 * (Supabase, таблиците от §3.1), затова локалният режим и базата изпълняват едни и същи интерфейси
 * (lib/admin/store/types.ts). Без React и без Next: ползват се и от тестовете, и от скрипта с примерните данни.
 */
import type { Surface } from "@/lib/visualizer/studio-types";

export type Role = "owner" | "sales" | "editor";
export const roles: readonly Role[] = ["owner", "sales", "editor"];

/** Служител (`app.staff`). Агентите не са служители. */
export interface StaffUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  active: boolean;
}

/* ───────────────────────── Запитвания (`inquiry`, `inquiry_contact`, `inquiry_item_snapshot` …) ───────────────────────── */

/** Четирите вида (решение 7 в ADMIN_PLAN.md §0) */
export type InquiryType = "product" | "room" | "callback" | "contact";
export const inquiryTypes: readonly InquiryType[] = ["product", "room", "callback", "contact"];

/** Статусите от §6.1 на спецификацията */
export type InquiryStatus = "new" | "in_progress" | "waiting" | "closed" | "dropped";
export const inquiryStatuses: readonly InquiryStatus[] = ["new", "in_progress", "waiting", "closed", "dropped"];
export const activeStatuses: readonly InquiryStatus[] = ["new", "in_progress", "waiting"];

/** „Приключено“ изисква резултат: посещение, продажба или друго (§6.1, т. 5) */
export type ResultKind = "visit" | "sale" | "other";
export const resultKinds: readonly ResultKind[] = ["visit", "sale", "other"];

export interface InquiryResult {
  kind: ResultKind;
  /** задължително при „друго“ */
  note: string | null;
}

/** Личните данни стоят отделно (`inquiry_contact`): виждат ги само собственикът и продажбите */
export interface InquiryContact {
  name: string;
  phone: string;
  email: string;
  message: string;
  /** само за „Обадете ми се“: удобно време */
  preferredTime: string | null;
}

export interface Inquiry {
  id: string;
  /** Z-2026-000123 */
  number: string;
  type: InquiryType;
  status: InquiryStatus;
  /** ISO, UTC */
  createdAt: string;
  updatedAt: string;
  /** откъде е изпратено: адресът и името на страницата */
  source: { page: string; label: string };
  assigneeId: string | null;
  /** ГГГГ-ММ-ДД по софийско време */
  nextContactOn: string | null;
  result: InquiryResult | null;
  dropReason: string | null;
  /** снимката на стаята (затворена; в базата се отваря с краткотраен подписан линк) */
  roomImage: string | null;
  /** снимката е изтрита по срока за съхранение (§10: до 30 дни след приключване) */
  roomImageExpired: boolean;
  contact: InquiryContact;
  /** за едновременната работа: записът минава само при очакваната версия (§3.1) */
  version: number;
}

/** Копие на продукта към момента на изпращане (`inquiry_item_snapshot`), без цената */
export interface InquiryItem {
  id: string;
  inquiryId: string;
  /** за стая: повърхността; за продукт: null */
  surface: Surface | null;
  variantId: string | null;
  code: string;
  name: string;
  size: string | null;
  href: string | null;
  /** продуктът вече го няма в каталога: остава в запитването с бележка */
  archived: boolean;
}

/** Цената, която клиентът е видял (`inquiry_item_price`): отделна част, само за собственика и продажбите (решение 3) */
export interface InquiryItemPrice {
  itemId: string;
  inquiryId: string;
  amount: number;
  currency: "EUR" | "BGN";
  unit: string | null;
  /** цената преди намалението, ако е имало */
  oldAmount: number | null;
}

export type InquiryEventKind = "created" | "claimed" | "assigned" | "status" | "reopened" | "next_contact" | "note";

/** История (`inquiry_event`): само се добавя */
export interface InquiryEvent {
  id: string;
  inquiryId: string;
  at: string;
  actorId: string | null;
  kind: InquiryEventKind;
  from: string | null;
  to: string | null;
  /** причина, резултат или дата, за да се чете историята */
  detail: string | null;
}

export interface InquiryNote {
  id: string;
  inquiryId: string;
  at: string;
  authorId: string;
  text: string;
}

/** Задача „Обади се“ (`inquiry_task`): създава се от датата за следващ контакт */
export interface InquiryTask {
  id: string;
  inquiryId: string;
  assigneeId: string | null;
  /** ГГГГ-ММ-ДД по софийско време */
  dueOn: string;
  createdAt: string;
  doneAt: string | null;
}

/* ───────────────────────── Журнал (`audit_log`) ───────────────────────── */

export type AuditAction = "insert" | "update" | "delete" | "deny" | "export" | "login" | "logout";

export interface AuditEntry {
  id: string;
  at: string;
  actorKind: "staff" | "agent" | "system";
  actorId: string | null;
  action: AuditAction;
  /** таблица или раздел: inquiry, inquiry_note, inquiry_task, session … */
  entity: string;
  entityId: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  /** адрес, причина за отказ; без лични данни */
  meta: Record<string, unknown> | null;
}
