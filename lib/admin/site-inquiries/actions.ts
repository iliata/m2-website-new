"use server";
/**
 * Сървърните действия за запитванията: ръчна смяна на статуса, „Поеми“, смяна на отговорника и вътрешна бележка. Правото се
 * проверява на сървъра (`inquiries.work`: собственик и продажби), не само със скрит бутон; отказът влиза в журнала
 * (guard.ts). Действие за изтриване няма.
 */
import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { agentAdminText, siteStatusLabel } from "@/content/admin-agent";
import { inquiryStoreOrNull } from "@/lib/inquiries/agent-runtime";
import { checkStaff } from "../guard";
import { addSiteNote, assignSiteInquiry, changeSiteStatus } from "./change";
import type { SiteActionState } from "./action-state";

const e = agentAdminText.errors;
const str = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v : "";
};
const fail = (message: string, errors: SiteActionState["errors"] = {}): SiteActionState => ({ status: "error", message, errors, at: Date.now() });

export async function changeSiteInquiryStatus(_prev: SiteActionState, form: FormData): Promise<SiteActionState> {
  const c = await checkStaff("inquiries.work", "site-inquiry.status");
  if (!c.ok) {
    if (c.reason === "disabled") notFound();
    if (c.reason === "anonymous") redirect("/admin/vhod");
    return fail(e.forbidden);
  }
  const inquiries = inquiryStoreOrNull();
  if (!inquiries) return fail(e.unavailable);

  let outcome;
  try {
    outcome = await changeSiteStatus({ user: c.ctx.user, inquiries, audit: c.ctx.store.audit }, { id: str(form, "id"), to: str(form, "to"), offer: str(form, "offer") });
  } catch {
    return fail(e.generic);
  }
  if (!outcome.ok) {
    if (outcome.reason === "not_found") return fail(e.notFound);
    if (outcome.reason === "bad_status") return fail("", { status: e.badStatus });
    if (outcome.reason === "bad_offer") return fail("", { offer: e.badOffer });
    if (outcome.reason === "illegal") return fail("", { status: e.illegal(siteStatusLabel[outcome.from], siteStatusLabel[outcome.to]) });
    return fail("", { offer: e.offerNotAllowed });
  }
  revalidatePath("/admin", "layout");
  return { status: "ok", message: outcome.changed ? e.saved : e.unchanged, at: Date.now() };
}

async function assign(form: FormData, claim: boolean, where: string): Promise<SiteActionState> {
  const c = await checkStaff("inquiries.work", where);
  if (!c.ok) {
    if (c.reason === "disabled") notFound();
    if (c.reason === "anonymous") redirect("/admin/vhod");
    return fail(e.forbidden);
  }
  const inquiries = inquiryStoreOrNull();
  if (!inquiries) return fail(e.unavailable);
  let outcome;
  try {
    outcome = await assignSiteInquiry(
      { user: c.ctx.user, inquiries, audit: c.ctx.store.audit, staff: c.ctx.store.staff },
      { id: str(form, "id"), assigneeId: str(form, "assigneeId"), claim },
    );
  } catch {
    return fail(e.generic);
  }
  revalidatePath("/admin", "layout");
  if (!outcome.ok) {
    if (outcome.reason === "not_found") return fail(e.notFound);
    if (outcome.reason === "bad_assignee") return fail("", { assignee: e.badAssignee });
    if (outcome.reason === "taken") return fail(e.taken((await c.ctx.store.staff.get(outcome.assigneeId))?.name ?? e.someoneElse));
    return fail(e.generic);
  }
  return { status: "ok", message: outcome.changed ? e.saved : e.sameAssignee, at: Date.now() };
}

/** „Поеми“: само едно поемане успява; другият вижда кой го е взел */
export async function claimSiteInquiry(_prev: SiteActionState, form: FormData): Promise<SiteActionState> {
  return assign(form, true, "site-inquiry.claim");
}

/** Дава запитването на друг служител или маха отговорника */
export async function changeSiteInquiryAssignee(_prev: SiteActionState, form: FormData): Promise<SiteActionState> {
  return assign(form, false, "site-inquiry.assign");
}

/** Вътрешна бележка по запитването: само за панела; в журнала влиза без текста */
export async function addSiteInquiryNote(_prev: SiteActionState, form: FormData): Promise<SiteActionState> {
  const c = await checkStaff("inquiries.work", "site-inquiry.note");
  if (!c.ok) {
    if (c.reason === "disabled") notFound();
    if (c.reason === "anonymous") redirect("/admin/vhod");
    return fail(e.forbidden);
  }
  const inquiries = inquiryStoreOrNull();
  if (!inquiries) return fail(e.unavailable);
  let outcome;
  try {
    outcome = await addSiteNote({ user: c.ctx.user, inquiries, audit: c.ctx.store.audit }, { id: str(form, "id"), text: str(form, "text") });
  } catch {
    return fail(e.generic);
  }
  if (!outcome.ok) {
    if (outcome.reason === "not_found") return fail(e.notFound);
    return fail("", { note: outcome.reason === "empty" ? e.noteEmpty : e.noteTooLong });
  }
  revalidatePath("/admin", "layout");
  return { status: "ok", message: e.noteSaved, at: Date.now() };
}
