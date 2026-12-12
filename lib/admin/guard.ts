/**
 * Проверките на сървъра (ADMIN_PLAN.md §3.2, преграда 1). Всяка страница, всяко сървърно действие и всеки адрес
 * на панела минава оттук. Ролята идва само от интерфейса за вход, затова същите проверки важат и с истинския вход.
 *
 * - панелът не е включен (продукционна версия без истински вход) → 404;
 * - няма вход → към входа (страници) или 401 (API);
 * - ролята няма право → „Нямате достъп“ (страници), отказ (действия) или 403 (API); всеки отказ влиза в журнала.
 */
import "server-only";
import { notFound, redirect } from "next/navigation";
import { adminEnabled, getAuthProvider } from "./auth";
import { can, type Permission } from "./permissions";
import { getStore } from "./store";
import type { AdminStore } from "./store/types";
import type { StaffUser } from "./types";

export interface StaffContext {
  user: StaffUser;
  store: AdminStore;
}

async function denyLog(store: AdminStore, user: StaffUser, permission: Permission, where: string) {
  try {
    await store.audit.record({
      actorKind: "staff",
      actorId: user.id,
      action: "deny",
      entity: "permission",
      entityId: permission,
      before: null,
      after: null,
      meta: { role: user.role, where },
    });
  } catch {}
}

export type Checked = { ok: true; ctx: StaffContext } | { ok: false; reason: "disabled" | "anonymous" | "forbidden"; user?: StaffUser };

/** Общата проверка, без отговор: ползват я страниците, действията и API */
export async function checkStaff(permission: Permission | null, where: string): Promise<Checked> {
  const auth = getAuthProvider();
  if (!auth || !adminEnabled()) return { ok: false, reason: "disabled" };
  const user = await auth.currentUser();
  if (!user) return { ok: false, reason: "anonymous" };
  const store = getStore();
  if (permission && !can(user.role, permission)) {
    await denyLog(store, user, permission, where);
    return { ok: false, reason: "forbidden", user };
  }
  return { ok: true, ctx: { user, store } };
}

/** За страниците: 404, вход или контекстът; при липса на право `denied: true` (страницата показва отказа) */
export async function requirePage(permission: Permission | null, where: string): Promise<StaffContext & { denied: boolean }> {
  const c = await checkStaff(permission, where);
  if (c.ok) return { ...c.ctx, denied: false };
  if (c.reason === "disabled") notFound();
  if (c.reason === "anonymous") redirect("/admin/vhod");
  return { user: c.user!, store: getStore(), denied: true };
}

/** За адресите под /api/admin: отговорът при отказ или контекстът */
export async function requireApi(permission: Permission, where: string): Promise<StaffContext | Response> {
  const c = await checkStaff(permission, where);
  if (c.ok) return c.ctx;
  // при Access няма „вход“ в сайта: който е минал Access, но не е служител, получава 403
  const anonymous = c.reason === "anonymous" && getAuthProvider()?.kind !== "access";
  const status = c.reason === "disabled" ? 404 : anonymous ? 401 : 403;
  return new Response(status === 404 ? "Not Found" : status === 401 ? "Unauthorized" : "Forbidden", { status });
}
