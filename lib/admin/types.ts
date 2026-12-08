/**
 * Типовете на админ панела (ADMIN_PLAN.md, §3 и §0). Те описват данните така, както ще ги пази истинската база
 * (Supabase, таблиците от §3.1), затова локалният режим и базата изпълняват едни и същи интерфейси
 * (lib/admin/store/types.ts). Без React и без Next: ползват се и от тестовете, и от скрипта с примерните данни.
 */
export type Role = "owner" | "sales" | "editor";
export const roles: readonly Role[] = ["owner", "sales", "editor"];

/** Служител (`app.staff`). Агентите не са служители. */
export interface StaffUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  active: boolean;
}

/* ───────────────────────── Журнал (`audit_log`) ───────────────────────── */

export type AuditAction = "insert" | "update" | "delete" | "deny" | "export" | "login" | "logout";

export interface AuditEntry {
  id: string;
  at: string;
  actorKind: "staff" | "agent" | "system";
  actorId: string | null;
  action: AuditAction;
  /** таблица или раздел: site_inquiry, series_site, content, session … */
  entity: string;
  entityId: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  /** адрес, причина за отказ; без лични данни */
  meta: Record<string, unknown> | null;
}
