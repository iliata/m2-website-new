/**
 * Кой е служителят по пропуска на Access (docs/plans/admin-production-plan.md § 1.1, точки 3–5). Без Next: същата
 * логика се тества с истински подписани пропуски и база на sqlite.
 *
 * - няма пропуск или пропускът не минава проверката → отказ;
 * - пропуск без имейл или със `common_name` (служебен токен: проверките и агентът) → отказ, каквото и да има в
 *   таблицата. Агентът минава само през подписаните адреси, не през панела;
 * - имейлът се търси в `admin_staff` при всяка заявка: непознат или спрян → отказ;
 * - ако няма нито един активен собственик и имейлът е точно `M2_ADMIN_OWNER_EMAIL`, той става собственик веднъж
 *   (записва се в журнала). Щом има собственик, настройката не прави нищо.
 */
import type { AuditRepository } from "../store/types";
import type { D1StaffRepository } from "../store/d1-staff";
import { normalEmail } from "../store/d1-staff";
import type { StaffUser } from "../types";
import { verifyAccessJwt, type KeySource, type VerifyResult } from "./access-jwt";

export type AccessDeny = Extract<VerifyResult, { ok: false }>["reason"] | "missing" | "service_token" | "unknown" | "inactive";
export type AccessResolution = { ok: true; user: StaffUser; bootstrapped: boolean } | { ok: false; reason: AccessDeny };

export interface AccessDeps {
  issuer: string;
  aud: string;
  keys: KeySource;
  staff: D1StaffRepository;
  audit: AuditRepository;
  /** M2_ADMIN_OWNER_EMAIL или празно */
  ownerEmail?: string;
  now?: number;
}

export async function resolveAccessUser(token: string | null | undefined, deps: AccessDeps): Promise<AccessResolution> {
  if (!token) return { ok: false, reason: "missing" };
  const v = await verifyAccessJwt(token, { issuer: deps.issuer, aud: deps.aud, keys: deps.keys, now: deps.now });
  if (!v.ok) return deny(deps, v.reason);
  const { email, common_name } = v.claims;
  if (!email || common_name) return deny(deps, "service_token");

  let user = await deps.staff.byEmail(email);
  let bootstrapped = false;
  if (!user && deps.ownerEmail && normalEmail(deps.ownerEmail) === normalEmail(email)) {
    user = await deps.staff.bootstrapOwner(email);
    bootstrapped = !!user;
    // друга заявка може да го е създала в същия момент
    user ??= await deps.staff.byEmail(email);
  }
  if (!user) return deny(deps, "unknown");
  if (!user.active) return deny(deps, "inactive", user.id);
  return { ok: true, user, bootstrapped };
}

/** Отказите с валиден пропуск влизат в журнала; без имейл и без лични данни */
async function deny(deps: AccessDeps, reason: AccessDeny, actorId: string | null = null): Promise<AccessResolution> {
  if (reason === "service_token" || reason === "unknown" || reason === "inactive") {
    try {
      await deps.audit.record({ actorKind: actorId ? "staff" : "system", actorId, action: "deny", entity: "session", entityId: "access", before: null, after: null, meta: { reason } });
    } catch {}
  }
  return { ok: false, reason };
}
