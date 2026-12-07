/**
 * Кой вход ползва панелът. Затваря се по подразбиране: в продукционна версия панелът е достъпен само ако има
 * истински доставчик на вход. Такъв още няма (Supabase Auth идва с отложения етап 1), затова там `getAuthProvider()`
 * връща null и всички адреси на панела дават 404.
 */
import "server-only";
import { getStore } from "../store";
import { createDevAuth, devAuthAllowed } from "./dev";
import type { AuthProvider } from "./types";

/** Истинският вход. Тук се връща Supabase Auth (парола + код), когато ключовете му са настроени. */
function productionProvider(): AuthProvider | null {
  return null;
}

export function getAuthProvider(): AuthProvider | null {
  if (process.env.NODE_ENV === "production") return productionProvider();
  if (devAuthAllowed()) return createDevAuth(getStore().staff);
  return null;
}

export const adminEnabled = (): boolean => getAuthProvider() !== null;
