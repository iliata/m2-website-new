"use server";
/**
 * Сървърните действия на панела. Всяко минава през `checkStaff` (правата на сървъра, не само скрит бутон),
 * после през правилата (lib/admin/inquiries/rules.ts) и чак тогава през хранилището, което пише и журнала.
 */
import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { adminText, resultLabel, statusLabel } from "@/content/admin";
import type { ActionState } from "./action-state";
import { getAuthProvider } from "./auth";
import { sofiaDay, showDay } from "./dates";
import { checkStaff, type StaffContext } from "./guard";
import { getStore } from "./store";
import { assignChange, nextContactChange, noteError, statusChange, type RuleOutcome } from "./inquiries/rules";
import type { Permission } from "./permissions";
import type { Actor, InquiryChange } from "./store/types";
import type { Inquiry, StaffUser } from "./types";

const e = adminText.errors;
const str = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v : "";
};
const fail = (message: string, extra: Partial<ActionState> = {}): ActionState => ({ status: "error", message, at: Date.now(), ...extra });

async function staffOr(permission: Permission, where: string): Promise<StaffContext | ActionState> {
  const c = await checkStaff(permission, where);
  if (c.ok) return c.ctx;
  if (c.reason === "disabled") notFound();
  if (c.reason === "anonymous") redirect("/admin/vhod");
  return fail(e.forbidden);
}

const actorOf = (u: StaffUser): Actor => ({ kind: "staff", id: u.id });

async function loadInquiry(ctx: StaffContext, form: FormData) {
  const number = str(form, "number");
  return number ? ctx.store.inquiries.getByNumber(number) : null;
}

/** кратко описание на записа за „Друг служител промени записа“ */
async function describe(ctx: StaffContext, i: Pick<Inquiry, "status" | "assigneeId" | "nextContactOn" | "result" | "dropReason">) {
  const staff = await ctx.store.staff.list();
  const name = (id: string | null) => staff.find((s) => s.id === id)?.name ?? adminText.detail.nobody;
  const parts = [`${adminText.detail.status}: ${statusLabel[i.status]}`, `${adminText.detail.assignee}: ${name(i.assigneeId)}`];
  if (i.nextContactOn) parts.push(`${adminText.detail.nextContact}: ${showDay(i.nextContactOn)}`);
  if (i.result) parts.push(`${adminText.detail.result}: ${resultLabel[i.result.kind]}`);
  if (i.dropReason) parts.push(`${adminText.detail.reason}: ${i.dropReason}`);
  return parts.join(" · ");
}

async function applyOutcome(ctx: StaffContext, inq: Inquiry, version: number, outcome: RuleOutcome): Promise<ActionState> {
  if (!outcome.ok) return { status: "error", errors: outcome.errors, at: Date.now() };
  const res = await ctx.store.inquiries.apply(inq.id, version, outcome.change as InquiryChange, actorOf(ctx.user));
  if (res.ok) {
    revalidatePath("/admin", "layout");
    return { status: "ok", message: adminText.detail.saved, at: Date.now() };
  }
  if (res.reason === "not_found") return fail(e.notFound);
  return fail(e.conflict, {
    conflict: { mine: await describe(ctx, { ...inq, ...outcome.change.patch }), now: await describe(ctx, res.current) },
  });
}

/* ───────────────────────── Вход (разработчески) ───────────────────────── */

export async function signInAs(form: FormData): Promise<void> {
  const auth = getAuthProvider();
  if (!auth) notFound();
  const res = await auth.signIn({ userId: str(form, "userId") });
  if (res.ok) {
    await getStore().audit.record({ actorKind: "staff", actorId: res.user.id, action: "login", entity: "session", entityId: auth.kind, before: null, after: { role: res.user.role }, meta: null });
  }
  redirect(res.ok ? str(form, "next") || "/admin" : "/admin/vhod");
}

export async function signOut(): Promise<void> {
  const auth = getAuthProvider();
  if (!auth) notFound();
  const user = await auth.currentUser();
  await auth.signOut();
  if (user) {
    await getStore().audit.record({ actorKind: "staff", actorId: user.id, action: "logout", entity: "session", entityId: auth.kind, before: null, after: null, meta: null });
  }
  redirect("/admin/vhod");
}

/* ───────────────────────── Запитвания ───────────────────────── */

/** „Поеми“: само едно поемане успява; другият вижда кой го е взел */
export async function claimInquiry(_prev: ActionState, form: FormData): Promise<ActionState> {
  const ctx = await staffOr("inquiries.work", "claim");
  if (!("user" in ctx)) return ctx;
  const inq = await loadInquiry(ctx, form);
  if (!inq) return fail(e.notFound);
  const res = await ctx.store.inquiries.claim(inq.id, actorOf(ctx.user));
  if (res.ok) {
    revalidatePath("/admin", "layout");
    return { status: "ok", message: adminText.detail.saved, at: Date.now() };
  }
  if (res.reason === "not_found") return fail(e.notFound);
  const who = res.takenBy === ctx.user.id ? ctx.user.name : (await ctx.store.staff.get(res.takenBy))?.name ?? "друг служител";
  revalidatePath("/admin", "layout");
  return fail(e.taken(who));
}

export async function changeStatus(_prev: ActionState, form: FormData): Promise<ActionState> {
  const ctx = await staffOr("inquiries.work", "status");
  if (!("user" in ctx)) return ctx;
  const inq = await loadInquiry(ctx, form);
  if (!inq) return fail(e.notFound);
  const outcome = statusChange(
    inq,
    { to: str(form, "to"), nextContactOn: str(form, "nextContactOn"), result: str(form, "result"), resultNote: str(form, "resultNote"), reason: str(form, "reason") },
    ctx.user.id,
    sofiaDay(new Date()),
  );
  return applyOutcome(ctx, inq, Number(str(form, "version")), outcome);
}

export async function setNextContact(_prev: ActionState, form: FormData): Promise<ActionState> {
  const ctx = await staffOr("inquiries.work", "next-contact");
  if (!("user" in ctx)) return ctx;
  const inq = await loadInquiry(ctx, form);
  if (!inq) return fail(e.notFound);
  const day = str(form, "clear") ? null : str(form, "nextContactOn");
  return applyOutcome(ctx, inq, Number(str(form, "version")), nextContactChange(inq, day, ctx.user.id, sofiaDay(new Date())));
}

export async function assignInquiry(_prev: ActionState, form: FormData): Promise<ActionState> {
  const ctx = await staffOr("inquiries.work", "assign");
  if (!("user" in ctx)) return ctx;
  const inq = await loadInquiry(ctx, form);
  if (!inq) return fail(e.notFound);
  const target = await ctx.store.staff.get(str(form, "assigneeId"));
  return applyOutcome(ctx, inq, Number(str(form, "version")), assignChange(inq, target));
}

export async function addNote(_prev: ActionState, form: FormData): Promise<ActionState> {
  const ctx = await staffOr("inquiries.work", "note");
  if (!("user" in ctx)) return ctx;
  const inq = await loadInquiry(ctx, form);
  if (!inq) return fail(e.notFound);
  const text = str(form, "text");
  const errors = noteError(text);
  if (errors) return { status: "error", errors, at: Date.now() };
  const note = await ctx.store.inquiries.addNote(inq.id, text, actorOf(ctx.user));
  if (!note) return fail(e.notFound);
  revalidatePath("/admin", "layout");
  return { status: "ok", message: adminText.detail.saved, at: Date.now() };
}
