/**
 * Границата към хранилището на запитванията (спецификацията, D6). Сега я изпълнява само файлът за разработка
 * (local-store.ts). Изпълнението за истинския сайт ЧАКА решението за хостинг и база; когато дойде, изпълнява същите
 * четири метода (в базата: уникален индекс по `idempotency_key`, брояч `rev` от последователност, смяната на
 * статуса и редът в историята в една транзакция).
 */
import type { AdminInquiryList, AdminInquiryQuery } from "./admin-list";
import type { Inquiry, InquiryActor, InquiryNote, InquiryStatus, InquiryStatusEntry } from "./types";

/** Новият запис, преди хранилището да му даде `rev` и номер за клиента (`number`) */
export type NewInquiry = Omit<Inquiry, "rev" | "number">;

export interface CreateResult {
  /** false → вече има запис със същия ключ и той се връща непроменен */
  created: boolean;
  inquiry: Inquiry;
}

export interface ListQuery {
  /** курсорът от предишната страница; без него: от началото */
  cursor?: string | null;
  /** 1–200, по подразбиране 50 */
  limit?: number;
}

export interface ListPage {
  /** по `rev` нагоре: нови и променени след курсора; променен запис идва отново с новия си `rev` */
  items: Inquiry[];
  /** подава се при следващото теглене (и когато няма повече) */
  cursor: string;
  hasMore: boolean;
}

export interface StatusUpdate {
  actor: InquiryStatusEntry["actor"];
  /** само с `offer_created` и нататък */
  bizzioOfferNumber?: string;
  note?: string;
}

export type StatusResult =
  /** `changed: false` → записът вече е в този статус (повторена заявка): нищо не се пише втори път */
  | { ok: true; changed: boolean; inquiry: Inquiry }
  | { ok: false; reason: "not_found" }
  | { ok: false; reason: "illegal"; from: InquiryStatus; to: InquiryStatus };

export interface AssignUpdate {
  /** `admin:<id>` на служителя, който прави промяната */
  actor: InquiryActor;
  /** „Поеми“: успява само ако запитването няма отговорник */
  onlyIfFree?: boolean;
}

export type AssignResult =
  /** `changed: false` → отговорникът вече е този: нищо не се пише */
  | { ok: true; changed: boolean; inquiry: Inquiry }
  | { ok: false; reason: "not_found" }
  /** „Поеми“, но друг вече го е взел */
  | { ok: false; reason: "taken"; assigneeId: string; inquiry: Inquiry };

/** най-дългата вътрешна бележка */
export const NOTE_MAX = 2000;

export type NoteResult = { ok: true; inquiry: Inquiry; note: InquiryNote } | { ok: false; reason: "not_found" };

export interface InquiryStore {
  /** "local" (файл на диска) или името на базата */
  kind: string;
  /**
   * Един ключ → един запис, и при две едновременни заявки. Тук се издава и номерът за клиента (number.ts): пореден
   * за годината и уникален и при едновременно създаване. Повторена заявка връща първия запис със същия номер.
   */
  create(inquiry: NewInquiry): Promise<CreateResult>;
  getById(id: string): Promise<Inquiry | null>;
  /** хвърля `InvalidCursorError` при курсор, който не е издаден от хранилището */
  list(query?: ListQuery): Promise<ListPage>;
  /** сменя статуса и добавя ред в историята заедно */
  updateStatus(id: string, to: InquiryStatus, update: StatusUpdate): Promise<StatusResult>;
  /**
   * Сменя отговорника и добавя ред в историята му заедно. Атомарно: при две едновременни „Поеми“ успява едното.
   * Не мести `rev` и `updatedAt`: агентът не вижда отговорника и не трябва да тегли записа наново заради него.
   */
  assign(id: string, assigneeId: string | null, update: AssignUpdate): Promise<AssignResult>;
  /**
   * Добавя вътрешна бележка на служител (само за панела). Както отговорника, не мести `rev` и `updatedAt`: агентът
   * не вижда бележките и не трябва да тегли записа наново заради тях. Бележките само се добавят.
   */
  addNote(id: string, note: { authorId: string; text: string }): Promise<NoteResult>;
  /** списъкът за панела: филтри, търсене, най-новите първи, по страници (admin-list.ts) */
  adminList(query: AdminInquiryQuery): Promise<AdminInquiryList>;
}

export class InvalidCursorError extends Error {
  constructor() {
    super("inquiries: invalid cursor");
    this.name = "InvalidCursorError";
  }
}

export const encodeCursor = (rev: number) => `r${rev}`;

export function decodeCursor(cursor: string | null | undefined): number {
  if (cursor === undefined || cursor === null || cursor === "") return 0;
  const m = /^r(\d{1,15})$/.exec(cursor);
  if (!m) throw new InvalidCursorError();
  return Number(m[1]);
}

export const clampLimit = (limit: number | undefined) => Math.min(200, Math.max(1, Math.floor(limit ?? 50) || 50));

/**
 * Позволените преходи: new → seen → claimed → offer_created → converted, а „closed“ от всеки незавършен статус.
 * „converted“ и „closed“ са крайни. Прескачане (new → claimed) не се позволява.
 */
const next: Record<InquiryStatus, readonly InquiryStatus[]> = {
  new: ["seen", "closed"],
  seen: ["claimed", "closed"],
  claimed: ["offer_created", "closed"],
  offer_created: ["converted", "closed"],
  converted: [],
  closed: [],
};

/**
 * Правилото за смяна на отговорника, без хранилище. Връща новия запис, `null` (няма промяна) или „зает“.
 */
export function applyAssign(inquiry: Inquiry, assigneeId: string | null, update: AssignUpdate, at: string): { next: Inquiry | null } | { taken: string } {
  const current = inquiry.assigneeId ?? null;
  if (update.onlyIfFree && current && current !== assigneeId) return { taken: current };
  if (current === assigneeId) return { next: null };
  return {
    next: {
      ...inquiry,
      assigneeId,
      assignmentHistory: [...(inquiry.assignmentHistory ?? []), { at, assigneeId, actor: update.actor }],
    },
  };
}

export const canTransition = (from: InquiryStatus, to: InquiryStatus) => next[from].includes(to);
export const allowedTransitions = next;

/**
 * Правилото за смяна на статуса, без хранилище: ползват го всички изпълнения. Връща новия запис (без нов `rev`)
 * или причината за отказа; `null` → няма какво да се пише (повторена заявка).
 */
export function applyStatus(inquiry: Inquiry, to: InquiryStatus, update: StatusUpdate, at: string): { next: Inquiry | null } | { illegal: true } {
  const offer = update.bizzioOfferNumber?.trim() || undefined;
  if (inquiry.status === to) {
    // повторена заявка; номерът на офертата се допълва само ако още го няма
    if (offer && !inquiry.agentRefs.bizzioOfferNumber && (to === "offer_created" || to === "converted" || to === "closed")) {
      return { next: { ...inquiry, updatedAt: at, agentRefs: { ...inquiry.agentRefs, bizzioOfferNumber: offer } } };
    }
    return { next: null };
  }
  if (!canTransition(inquiry.status, to)) return { illegal: true };
  const keepsOffer = to === "offer_created" || to === "converted" || to === "closed";
  return {
    next: {
      ...inquiry,
      status: to,
      updatedAt: at,
      statusHistory: [...inquiry.statusHistory, { status: to, at, actor: update.actor, ...(update.note ? { note: update.note.slice(0, 200) } : {}) }],
      agentRefs: offer && keepsOffer && !inquiry.agentRefs.bizzioOfferNumber ? { ...inquiry.agentRefs, bizzioOfferNumber: offer } : inquiry.agentRefs,
    },
  };
}
