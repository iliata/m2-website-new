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
import type { InquiryStore } from "@/lib/inquiries/store";
import type { Inquiry, InquiryActor, InquiryStatus } from "@/lib/inquiries/types";
import type { AuditRepository } from "../store/types";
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
