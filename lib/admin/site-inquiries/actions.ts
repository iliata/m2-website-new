"use server";
/**
 * Сървърното действие за ръчна смяна на статуса на запитване от сайта. Правото се проверява на сървъра
 * (`inquiries.work`: собственик и продажби), не само със скрит бутон; отказът влиза в журнала (guard.ts).
 */
import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { agentAdminText, siteStatusLabel } from "@/content/admin-agent";
import { inquiryStoreOrNull } from "@/lib/inquiries/agent-runtime";
import { checkStaff } from "../guard";
import { changeSiteStatus } from "./change";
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
  revalidatePath("/admin/agent", "layout");
  return { status: "ok", message: outcome.changed ? e.saved : e.unchanged, at: Date.now() };
}
