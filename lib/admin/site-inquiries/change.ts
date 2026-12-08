/**
 * Ръчната смяна на статуса на запитване от сайта (M4, изискване 4). Без Next и без „server-only“, за да се тества:
 * сървърното действие (actions.ts) първо проверява правата и после вика тази функция.
 *
 * Правилата са същите като за агента (lib/inquiries/store.ts, `applyStatus`): стъпка по стъпка напред или
 * „приключено“; номер на оферта само от „има оферта“ нататък. В историята влиза `admin:<id на служителя>`, а
 * промяната се записва и в журнала на панела. Запитвания не се трият: такова действие няма.
 */
import { offerNumberPattern, offerStatuses } from "@/lib/inquiries/agent-http";
import { isInquiryStatus } from "@/lib/inquiries/admin-list";
import { NOTE_MAX, type InquiryStore } from "@/lib/inquiries/store";
import type { Inquiry, InquiryActor, InquiryNote, InquiryStatus } from "@/lib/inquiries/types";
import { can } from "../permissions";
import type { AuditRepository, StaffRepository } from "../store/types";
import type { StaffUser } from "../types";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export const adminActor = (user: Pick<StaffUser, "id">): InquiryActor => `admin:${user.id}`;

export interface SiteStatusInput {
  id: string;
  to: string;
  offer: string;
}

export type SiteStatusOutcome =
  | { ok: true; changed: boolean; inquiry: Inquiry }
  | { ok: false; reason: "not_found" | "bad_status" | "bad_offer" | "offer_not_allowed" }
  | { ok: false; reason: "illegal"; from: InquiryStatus; to: InquiryStatus };

export async function changeSiteStatus(deps: { user: StaffUser; inquiries: InquiryStore; audit: AuditRepository }, input: SiteStatusInput): Promise<SiteStatusOutcome> {
  if (!uuid.test(input.id)) return { ok: false, reason: "not_found" };
  if (!isInquiryStatus(input.to)) return { ok: false, reason: "bad_status" };
  const to = input.to;
  const offer = input.offer.trim();
  if (offer) {
    if (!offerNumberPattern.test(offer)) return { ok: false, reason: "bad_offer" };
    if (!offerStatuses.includes(to)) return { ok: false, reason: "offer_not_allowed" };
  }

  const result = await deps.inquiries.updateStatus(input.id, to, { actor: adminActor(deps.user), ...(offer ? { bizzioOfferNumber: offer } : {}) });
  if (!result.ok) return result.reason === "not_found" ? { ok: false, reason: "not_found" } : { ok: false, reason: "illegal", from: result.from, to: result.to };
  if (!result.changed) return { ok: true, changed: false, inquiry: result.inquiry };

  const history = result.inquiry.statusHistory;
  const last = history.at(-1);
  // записът е сменил статуса, ако последният ред в историята е от този служител; иначе е допълнен само номерът
  const statusChanged = last?.status === to && last.actor === adminActor(deps.user) && last.at === result.inquiry.updatedAt;
  const before = statusChanged ? history.at(-2)?.status ?? null : to;
  // В журнала: без лични данни, само статусът и номерът на офертата. В базата това ще е една транзакция с промяната.
  await deps.audit.record({
    actorKind: "staff",
    actorId: deps.user.id,
    action: "update",
    entity: "site_inquiry",
    entityId: result.inquiry.id,
    before: { status: before },
    after: { status: to, ...(result.inquiry.agentRefs.bizzioOfferNumber ? { bizzioOfferNumber: result.inquiry.agentRefs.bizzioOfferNumber } : {}) },
    meta: { actor: adminActor(deps.user), role: deps.user.role },
  });
  return { ok: true, changed: true, inquiry: result.inquiry };
}

/* ───────────────────────── Отговорник ───────────────────────── */

export interface SiteAssignInput {
  id: string;
  /** id на служител; празно = без отговорник */
  assigneeId: string;
  /** „Поеми“: служителят взима запитването за себе си и успява само ако е свободно */
  claim: boolean;
}

export type SiteAssignOutcome =
  | { ok: true; changed: boolean; inquiry: Inquiry }
  | { ok: false; reason: "not_found" | "bad_assignee" }
  | { ok: false; reason: "taken"; assigneeId: string };

/**
 * Смяна на отговорника: „Поеми“ (за себе си, само ако е свободно), даване на друг служител или махане. Отговорник
 * може да е само активен служител с право да работи по запитвания. В историята на запитването влиза
 * `admin:<id>` на този, който прави промяната; промяната се записва и в журнала (без лични данни на клиента).
 */
export async function assignSiteInquiry(
  deps: { user: StaffUser; inquiries: InquiryStore; audit: AuditRepository; staff: StaffRepository },
  input: SiteAssignInput,
): Promise<SiteAssignOutcome> {
  if (!uuid.test(input.id)) return { ok: false, reason: "not_found" };
  const wanted = input.claim ? deps.user.id : input.assigneeId.trim() || null;
  if (wanted !== null) {
    const target = wanted === deps.user.id ? deps.user : await deps.staff.get(wanted);
    if (!target || !target.active || !can(target.role, "inquiries.work")) return { ok: false, reason: "bad_assignee" };
  }
  const before = (await deps.inquiries.getById(input.id))?.assigneeId ?? null;
  const result = await deps.inquiries.assign(input.id, wanted, { actor: adminActor(deps.user), onlyIfFree: input.claim });
  if (!result.ok) return result.reason === "not_found" ? { ok: false, reason: "not_found" } : { ok: false, reason: "taken", assigneeId: result.assigneeId };
  if (!result.changed) return { ok: true, changed: false, inquiry: result.inquiry };
  // В журнала: само id на служителите, без лични данни на клиента. В базата това ще е една транзакция с промяната.
  await deps.audit.record({
    actorKind: "staff",
    actorId: deps.user.id,
    action: "update",
    entity: "site_inquiry",
    entityId: result.inquiry.id,
    before: { assigneeId: before },
    after: { assigneeId: wanted },
    meta: { actor: adminActor(deps.user), role: deps.user.role, op: input.claim ? "claim" : "assign" },
  });
  return { ok: true, changed: true, inquiry: result.inquiry };
}

/* ───────────────────────── Вътрешни бележки ───────────────────────── */

export interface SiteNoteInput {
  id: string;
  text: string;
}

export type SiteNoteOutcome = { ok: true; inquiry: Inquiry; note: InquiryNote } | { ok: false; reason: "not_found" | "empty" | "too_long" };

/**
 * Вътрешна бележка по запитване: само за панела, с автор и час. В журнала влиза, че служителят е добавил бележка
 * (кой, кога, към кое запитване, колко бележки има вече и id на новата), но НЕ и текстът ѝ: в него може да има лични данни на
 * клиента. Агентът и клиентът никога не получават бележките (agent-view.ts, customer-copy.ts).
 */
export async function addSiteNote(deps: { user: StaffUser; inquiries: InquiryStore; audit: AuditRepository }, input: SiteNoteInput): Promise<SiteNoteOutcome> {
  if (!uuid.test(input.id)) return { ok: false, reason: "not_found" };
  const text = input.text.replace(/\r\n/g, "\n").trim();
  if (!text) return { ok: false, reason: "empty" };
  if (text.length > NOTE_MAX) return { ok: false, reason: "too_long" };
  const result = await deps.inquiries.addNote(input.id, { authorId: deps.user.id, text });
  if (!result.ok) return { ok: false, reason: "not_found" };
  await deps.audit.record({
    actorKind: "staff",
    actorId: deps.user.id,
    action: "update",
    entity: "site_inquiry",
    entityId: result.inquiry.id,
    before: { notes: (result.inquiry.notes?.length ?? 1) - 1 },
    after: { notes: result.inquiry.notes?.length ?? 1 },
    meta: { actor: adminActor(deps.user), role: deps.user.role, op: "note", noteId: result.note.id },
  });
  return result;
}
