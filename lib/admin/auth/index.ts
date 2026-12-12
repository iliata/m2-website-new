/**
 * Кой вход ползва панелът. Затваря се по подразбиране: в продукционна версия има доставчик само ако изрично е
 * настроен входът през Cloudflare Access (`accessSettings()`, етап П1). Иначе `getAuthProvider()` връща null и всички
 * адреси на панела дават 404.
 *
 * Панелът е включен (`adminEnabled`) само ако има и доставчик, и хранилище. В продукция хранилището идва с етап П2
 * (D1), затова дотогава страниците на панела дават 404 дори с настроен вход; отговаря само `/api/admin/session`.
 */
import "server-only";
import { getStore, storeAvailable } from "../store";
import { accessSettings, createAccessAuth } from "./access";
import { createDevAuth, devAuthAllowed } from "./dev";
import type { AuthProvider } from "./types";

/** Истинският вход: Cloudflare Access, само когато е изрично настроен */
function productionProvider(): AuthProvider | null {
  const s = accessSettings();
  return s ? createAccessAuth(s) : null;
}

export function getAuthProvider(): AuthProvider | null {
  if (process.env.NODE_ENV === "production") return productionProvider();
  if (devAuthAllowed()) return createDevAuth(getStore().staff);
  return null;
}

export const adminEnabled = (): boolean => getAuthProvider() !== null && storeAvailable();
