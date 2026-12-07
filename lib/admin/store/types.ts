/**
 * Границата към хранилището (ADMIN_PLAN.md, „Локален режим“). Нито един екран и нито едно сървърно действие на
 * панела не пипа данните освен през тези интерфейси. Сега ги изпълнява локалният файл (local.ts); после ги изпълнява
 * Supabase (таблиците от §3.1, промените през функции в базата в една транзакция), без промяна в екраните.
 *
 * Правило за всяка промяна: тя и записът в журнала стават заедно (в базата: тригерът `app.audit()`).
 */
import type {
  AuditEntry,
  Inquiry,
  InquiryEvent,
  InquiryItem,
  InquiryItemPrice,
  InquiryNote,
  InquiryStatus,
  InquiryTask,
  InquiryType,
  StaffUser,
} from "../types";

/** Кой прави промяната (за журнала) */
export interface Actor {
  kind: "staff" | "agent" | "system";
  id: string | null;
}

/* ───────────────────────── Служители ───────────────────────── */

export interface StaffRepository {
  list(): Promise<StaffUser[]>;
  get(id: string): Promise<StaffUser | null>;
}

/* ───────────────────────── Запитвания ───────────────────────── */

export type Period = "7" | "30" | "90" | "all";

export interface InquiryQuery {
  /** "active" = ново, в работа, чака */
  status?: InquiryStatus | "active" | "all";
  /** id на служител, "none" (без отговорник) или нищо */
  assignee?: string | "none";
  type?: InquiryType;
  period?: Period;
  /** номер, име, телефон или имейл */
  search?: string;
  /** само с отворена задача за днес или просрочена (по софийско време) */
  task?: "today" | "overdue";
  /** днешната дата ГГГГ-ММ-ДД (по софийско време); подава се, за да не зависи от часовника на сървъра */
  today: string;
  /** сега, ISO; за периода */
  now: string;
  offset?: number;
  limit?: number;
}

export interface InquiryRow extends Inquiry {
  /** датата на отворената задача, ако има */
  openTaskOn: string | null;
}

export interface InquiryList {
  rows: InquiryRow[];
  total: number;
}

/** Промяна, вече проверена от правилата (lib/admin/inquiries/rules.ts) */
export interface InquiryChange {
  patch: Partial<Pick<Inquiry, "status" | "assigneeId" | "nextContactOn" | "result" | "dropReason">>;
  events: Omit<InquiryEvent, "id" | "inquiryId" | "at" | "actorId">[];
  /** какво става с отворената задача: нова дата, затваряне или нищо */
  task: { kind: "set"; dueOn: string; assigneeId: string | null } | { kind: "close" } | null;
}

export type ChangeResult =
  | { ok: true; inquiry: Inquiry }
  | { ok: false; reason: "not_found" }
  /** записът е сменен от друг служител: връща се сегашното състояние */
  | { ok: false; reason: "conflict"; current: Inquiry };

export type ClaimResult =
  | { ok: true; inquiry: Inquiry }
  | { ok: false; reason: "not_found" }
  /** само едно поемане успява; другият вижда кой го е взел */
  | { ok: false; reason: "taken"; takenBy: string; current: Inquiry };

export interface InquiryRepository {
  list(query: InquiryQuery): Promise<InquiryList>;
  /** по номер (Z-2026-000123) */
  getByNumber(number: string): Promise<Inquiry | null>;
  items(inquiryId: string): Promise<InquiryItem[]>;
  /** отделната част с цените: викат я само собственикът и продажбите */
  prices(inquiryId: string): Promise<InquiryItemPrice[]>;
  events(inquiryId: string): Promise<InquiryEvent[]>;
  notes(inquiryId: string): Promise<InquiryNote[]>;
  /** атомарно: успява само ако няма отговорник */
  claim(inquiryId: string, actor: Actor): Promise<ClaimResult>;
  /** атомарно: успява само при очакваната версия */
  apply(inquiryId: string, expectedVersion: number, change: InquiryChange, actor: Actor): Promise<ChangeResult>;
  addNote(inquiryId: string, text: string, actor: Actor): Promise<InquiryNote | null>;
}

/* ───────────────────────── Задачи ───────────────────────── */

export interface TaskQuery {
  assigneeId?: string;
  /** "today" = за днес, "overdue" = преди днес; само отворените */
  due: "today" | "overdue";
  today: string;
}

export interface TaskRepository {
  /** брой отворени задачи (на един служител, ако има `assigneeId`) */
  count(query: TaskQuery): Promise<number>;
  list(query: TaskQuery): Promise<InquiryTask[]>;
}

/* ───────────────────────── Журнал ───────────────────────── */

export interface AuditQuery {
  actorId?: string;
  entity?: string;
  /** ГГГГ-ММ-ДД, включително */
  from?: string;
  to?: string;
  offset?: number;
  limit?: number;
}

export interface AuditRepository {
  /** само за събития без промяна на данни: отказ, износ, вход, изход */
  record(entry: Omit<AuditEntry, "id" | "at">): Promise<void>;
  list(query: AuditQuery): Promise<{ rows: AuditEntry[]; total: number }>;
}

export interface AdminStore {
  /** "local" (файл на диска) или "supabase" */
  kind: string;
  staff: StaffRepository;
  inquiries: InquiryRepository;
  tasks: TaskRepository;
  audit: AuditRepository;
}
