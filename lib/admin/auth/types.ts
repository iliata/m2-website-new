/**
 * Границата към входа (ADMIN_PLAN.md, „Локален режим“). Проверките на правата (lib/admin/guard.ts) питат само този
 * интерфейс кой е служителят и каква е ролята му, затова остават същите, когато Supabase Auth (парола + код от
 * телефона) замени разработческия вход.
 */
import type { StaffUser } from "../types";

export interface SignInInput {
  /** разработчески вход: id на тестовия служител */
  userId?: string;
  /** истински вход: имейл и парола, после код */
  email?: string;
  password?: string;
}

export type SignInResult = { ok: true; user: StaffUser } | { ok: false; error: "unknown" | "inactive" | "unsupported" };

export interface AuthProvider {
  /** "dev" (разработчески) или "access" (Cloudflare Access + D1, етап П1); "supabase" е от стария план */
  kind: "dev" | "access" | "supabase";
  /** текущият служител или null; спрян служител е null (проверява се при всяка заявка) */
  currentUser(): Promise<StaffUser | null>;
  signIn(input: SignInInput): Promise<SignInResult>;
  signOut(): Promise<void>;
}
