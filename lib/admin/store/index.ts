/**
 * Кое хранилище ползва панелът. Сега само локалното (файл), и то само при разработка и тестове. В продукционна
 * версия няма хранилище, докато не се свърже базата (ADMIN_PLAN.md, „Какво остава за базата и входа“); тогава
 * тук се връща Supabase изпълнението на същите интерфейси.
 */
import "server-only";
import { createLocalStore } from "./local";
import type { AdminStore } from "./types";

// в модула, не в globalThis: след промяна на кода при `next dev` се взема новата версия; всички екземпляри
// пишат в един файл под една ключалка, затова няколко екземпляра не си пречат
let local: AdminStore | undefined;

/** Има ли хранилище за панела. В продукция още няма (етап П2, D1) */
export const storeAvailable = (): boolean => process.env.NODE_ENV !== "production";

export function getStore(): AdminStore {
  if (process.env.NODE_ENV === "production") throw new Error("admin: няма настроена база за продукционна версия");
  return (local ??= createLocalStore());
}
