"use server";
/**
 * Входът и изходът на панела (разработчески). Действията за запитванията са в lib/admin/site-inquiries/actions.ts,
 * за каталога в lib/admin/catalog/actions.ts, за съдържанието в lib/admin/content/actions.ts.
 */
import { notFound, redirect } from "next/navigation";
import { getAuthProvider } from "./auth";
import { accessLogoutPath } from "./auth/access";
import { getStore } from "./store";

const str = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v : "";
};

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
  // при Access изходът е при Access: той изтрива своята бисквитка
  redirect(auth.kind === "access" ? accessLogoutPath : "/admin/vhod");
}
