/**
 * Разработческият вход: бисквитка с id на тестов служител и превключвател на ролите. Не може да се включи в
 * продукционна версия: `devAuthAllowed()` е false, щом сборката е продукционна (Next вгражда NODE_ENV при сглобяване,
 * затова и `NODE_ENV=development next start` не го включва), а `createDevAuth` хвърля грешка.
 */
import "server-only";
import { cookies } from "next/headers";
import type { StaffRepository } from "../store/types";
import type { AuthProvider } from "./types";

export const DEV_COOKIE = "m2_admin_dev";

export function devAuthAllowed(): boolean {
  const env = process.env.NODE_ENV;
  return env === "development" || env === "test";
}

export function createDevAuth(staff: StaffRepository): AuthProvider {
  if (!devAuthAllowed()) throw new Error("admin: разработческият вход е забранен в продукционна версия");
  return {
    kind: "dev",
    async currentUser() {
      const id = (await cookies()).get(DEV_COOKIE)?.value;
      if (!id) return null;
      const user = await staff.get(id);
      // спрян служител губи достъп при следващата заявка
      return user && user.active ? user : null;
    },
    async signIn({ userId }) {
      if (!userId) return { ok: false, error: "unsupported" };
      const user = await staff.get(userId);
      if (!user) return { ok: false, error: "unknown" };
      if (!user.active) return { ok: false, error: "inactive" };
      (await cookies()).set(DEV_COOKIE, user.id, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 12 });
      return { ok: true, user };
    },
    async signOut() {
      (await cookies()).delete(DEV_COOKIE);
    },
  };
}
