/**
 * Служителите на панела и журналът в D1 (migrations/0003_admin_staff.sql), етап П1 от
 * docs/plans/admin-production-plan.md. Без Next и без "server-only": ползват се и от тестовете на sqlite.
 *
 * Първият собственик (`bootstrapOwner`) е ЕДНА партида: редът се вмъква само ако няма активен собственик и няма ред
 * с този имейл, а записът в журнала само ако редът наистина е вмъкнат (проверка по новото id). Две едновременни
 * заявки не могат да създадат двама собственици: таблицата е една и партидата е една транзакция.
 */
import type { D1Database } from "@/lib/storage/d1";
import type { AuditEntry, Role, StaffUser } from "../types";
import type { AuditQuery, AuditRepository, StaffRepository } from "./types";

interface StaffRow {
  id: string;
  email: string;
  name: string;
  role: Role;
  active: number;
}

const toUser = (r: StaffRow): StaffUser => ({ id: r.id, name: r.name, email: r.email, role: r.role, active: r.active === 1 });

export interface D1StaffRepository extends StaffRepository {
  byEmail(email: string): Promise<StaffUser | null>;
  /** създава собственик с този имейл, само ако още няма активен собственик; връща го или null */
  bootstrapOwner(email: string): Promise<StaffUser | null>;
}

export const normalEmail = (email: string) => email.trim().toLowerCase();

export function createD1Staff(db: D1Database, now: () => Date = () => new Date()): D1StaffRepository {
  const cols = "id, email, name, role, active";
  return {
    async list() {
      const { results } = await db.prepare(`SELECT ${cols} FROM admin_staff ORDER BY created_at, id`).all<StaffRow>();
      return results.map(toUser);
    },
    async get(id) {
      const row = await db.prepare(`SELECT ${cols} FROM admin_staff WHERE id = ?`).bind(id).first<StaffRow>();
      return row ? toUser(row) : null;
    },
    async byEmail(email) {
      const row = await db.prepare(`SELECT ${cols} FROM admin_staff WHERE email = ?`).bind(normalEmail(email)).first<StaffRow>();
      return row ? toUser(row) : null;
    },
    async bootstrapOwner(email) {
      const mail = normalEmail(email);
      if (!mail.includes("@")) return null;
      const id = `st-${crypto.randomUUID()}`;
      const at = now().toISOString();
      const name = mail.split("@")[0];
      await db.batch([
        db
          .prepare(
            `INSERT INTO admin_staff (id, email, name, role, active, created_at, created_by, updated_at)
             SELECT ?, ?, ?, 'owner', 1, ?, 'bootstrap', ?
             WHERE NOT EXISTS (SELECT 1 FROM admin_staff WHERE role = 'owner' AND active = 1)
               AND NOT EXISTS (SELECT 1 FROM admin_staff WHERE email = ?)`,
          )
          .bind(id, mail, name, at, at, mail),
        db
          .prepare(
            `INSERT INTO admin_audit (id, at, actor_kind, actor_id, action, entity, entity_id, before, after, meta)
             SELECT ?, ?, 'system', NULL, 'insert', 'staff', ?, NULL, ?, ?
             WHERE EXISTS (SELECT 1 FROM admin_staff WHERE id = ?)`,
          )
          .bind(`au-${crypto.randomUUID()}`, at, id, JSON.stringify({ role: "owner", active: true }), JSON.stringify({ via: "M2_ADMIN_OWNER_EMAIL" }), id),
      ]);
      const row = await db.prepare(`SELECT ${cols} FROM admin_staff WHERE id = ?`).bind(id).first<StaffRow>();
      return row ? toUser(row) : null;
    },
  };
}

interface AuditRow {
  id: string;
  at: string;
  actor_kind: AuditEntry["actorKind"];
  actor_id: string | null;
  action: AuditEntry["action"];
  entity: string;
  entity_id: string | null;
  before: string | null;
  after: string | null;
  meta: string | null;
}

const parse = (s: string | null) => (s ? (JSON.parse(s) as Record<string, unknown>) : null);

export function createD1Audit(db: D1Database, now: () => Date = () => new Date()): AuditRepository {
  return {
    async record(entry) {
      await db
        .prepare(`INSERT INTO admin_audit (id, at, actor_kind, actor_id, action, entity, entity_id, before, after, meta) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .bind(
          `au-${crypto.randomUUID()}`,
          now().toISOString(),
          entry.actorKind,
          entry.actorId,
          entry.action,
          entry.entity,
          entry.entityId,
          entry.before ? JSON.stringify(entry.before) : null,
          entry.after ? JSON.stringify(entry.after) : null,
          entry.meta ? JSON.stringify(entry.meta) : null,
        )
        .run();
    },
    async list(query: AuditQuery) {
      const where: string[] = [];
      const args: (string | number)[] = [];
      const add = (sql: string, value: string) => {
        where.push(sql);
        args.push(value);
      };
      if (query.actorId) add("actor_id = ?", query.actorId);
      if (query.entity) add("entity = ?", query.entity);
      if (query.from) add("at >= ?", query.from);
      // „до“ включително: всичко от този ден
      if (query.to) add("at < ?", `${query.to}\uffff`);
      const w = where.length ? `WHERE ${where.join(" AND ")}` : "";
      const limit = Math.min(Math.max(query.limit ?? 50, 1), 200);
      const offset = Math.max(query.offset ?? 0, 0);
      const [rows, count] = await db.batch([
        db.prepare(`SELECT id, at, actor_kind, actor_id, action, entity, entity_id, before, after, meta FROM admin_audit ${w} ORDER BY seq DESC LIMIT ? OFFSET ?`).bind(...args, limit, offset),
        db.prepare(`SELECT COUNT(*) AS n FROM admin_audit ${w}`).bind(...args),
      ]);
      return {
        rows: (rows.results as unknown as AuditRow[]).map((r) => ({
          id: r.id,
          at: r.at,
          actorKind: r.actor_kind,
          actorId: r.actor_id,
          action: r.action,
          entity: r.entity,
          entityId: r.entity_id,
          before: parse(r.before),
          after: parse(r.after),
          meta: parse(r.meta),
        })),
        total: Number((count.results[0] as { n?: number } | undefined)?.n ?? 0),
      };
    },
  };
}
