/**
 * Входът в продукция: Cloudflare Access + таблицата `admin_staff` в D1 (етап П1,
 * docs/plans/admin-production-plan.md § 1). Затваря се по подразбиране: `accessSettings()` връща null, освен ако
 * изрично не са зададени `M2_ADMIN_AUTH=access`, `M2_ACCESS_TEAM_DOMAIN`, `M2_ACCESS_AUD` и има връзка с D1.
 * Тогава и само тогава `getAuthProvider()` връща този доставчик.
 *
 * Изходът е `/cdn-cgi/access/logout` (Access изтрива своята бисквитка).
 */
import "server-only";
import { headers } from "next/headers";
import { d1FromEnv, type D1Database } from "@/lib/storage/d1";
import { createD1Audit, createD1Staff } from "../store/d1-staff";
import { createAccessKeys, teamIssuer, type KeySource } from "./access-jwt";
import { resolveAccessUser, type AccessResolution } from "./access-core";
import type { AuthProvider } from "./types";

export const accessJwtHeader = "cf-access-jwt-assertion";
export const accessLogoutPath = "/cdn-cgi/access/logout";

export interface AccessSettings {
  issuer: string;
  aud: string;
  db: D1Database;
  ownerEmail?: string;
}

export function accessSettings(env: Record<string, string | undefined> = process.env): AccessSettings | null {
  if (env.M2_ADMIN_AUTH !== "access") return null;
  const issuer = teamIssuer(env.M2_ACCESS_TEAM_DOMAIN ?? "");
  const aud = env.M2_ACCESS_AUD?.trim();
  if (!issuer || !aud) return null;
  const db = d1FromEnv();
  if (!db) return null;
  return { issuer, aud, db, ownerEmail: env.M2_ADMIN_OWNER_EMAIL?.trim() || undefined };
}

// ключовете се пазят в паметта на екземпляра, по екип
const keyCache = new Map<string, KeySource>();
const keysFor = (issuer: string) => {
  let k = keyCache.get(issuer);
  if (!k) keyCache.set(issuer, (k = createAccessKeys(issuer)));
  return k;
};

export async function resolveCurrentAccess(s: AccessSettings): Promise<AccessResolution> {
  const token = (await headers()).get(accessJwtHeader);
  return resolveAccessUser(token, {
    issuer: s.issuer,
    aud: s.aud,
    keys: keysFor(s.issuer),
    staff: createD1Staff(s.db),
    audit: createD1Audit(s.db),
    ownerEmail: s.ownerEmail,
  });
}

export function createAccessAuth(s: AccessSettings): AuthProvider {
  return {
    kind: "access",
    async currentUser() {
      const r = await resolveCurrentAccess(s);
      return r.ok ? r.user : null;
    },
    async signIn() {
      // входът е при Access, преди сайта
      return { ok: false, error: "unsupported" };
    },
    async signOut() {},
  };
}
