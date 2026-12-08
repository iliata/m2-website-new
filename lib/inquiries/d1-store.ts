/**
 * The inquiry store on Cloudflare D1 (schema: migrations/0001_init.sql). Same behaviour as the development file
 * store (local-store.ts); the shared rules (`applyStatus`, `applyAssign`, the cursor) come from store.ts.
 *
 * D1 has no interactive transactions, only `batch()`: several statements applied in order as one transaction. So:
 *
 * - `create` is ONE batch. The number counter for the year and the `rev` counter move, and the row is inserted with
 *   the values they just got, inside the same transaction. All three statements carry the same guard ("no row with
 *   this idempotency key yet"), so a repeated submission moves nothing and gets the first row back. There is no
 *   read-then-write: two concurrent creates cannot get the same number, and numbers have no gaps.
 * - `updateStatus` and `assign` read the row, apply the rule in code, then write in one batch guarded by what was
 *   read (`rev`, respectively the current assignee). If another request got there first, the guard fails, nothing
 *   is written, and the rule is applied again to the fresh row that the same batch returned.
 * - The history rows are inserted only if the guarded write of the same batch happened: that write stamps the row
 *   with a one-time token (`last_write`) and the insert checks for it.
 *
 * Inquiries are never deleted. No Node APIs and no "server-only": the module is also loaded from proxy.ts.
 */
import type { D1Database, D1PreparedStatement } from "@/lib/storage/d1";
import { filterAdminInquiries, type AdminInquiryQuery } from "./admin-list";
import { inquiryYear } from "./number";
import {
  applyAssign,
  applyStatus,
  clampLimit,
  decodeCursor,
  encodeCursor,
  type AssignResult,
  type CreateResult,
  type InquiryStore,
  type NoteResult,
  type StatusResult,
} from "./store";
import type { Inquiry, InquiryAgentRefs, InquiryAssignmentEntry, InquiryNote, InquiryStatusEntry } from "./types";

/** how many times a guarded write is repeated when another request changed the row in between */
const MAX_ATTEMPTS = 5;

interface InquiryRow {
  id: string;
  number: string;
  idempotency_key: string;
  rev: number;
  created_at: string;
  updated_at: string;
  status: string;
  agent_refs: string;
  assignee_id: string | null;
  payload: string;
  last_write: string;
  status_history: string;
  assignments: string;
  notes: string;
}

/** The whole inquiry in one statement: the row plus its history, assignee changes and notes as JSON arrays */
const SELECT_INQUIRY = `SELECT i.id, i.number, i.idempotency_key, i.rev, i.created_at, i.updated_at, i.status, i.agent_refs, i.assignee_id, i.payload, i.last_write,
  (SELECT json_group_array(json_object('seq', h.seq, 'status', h.status, 'at', h.at, 'actor', h.actor, 'note', h.note)) FROM inquiry_status_history h WHERE h.inquiry_id = i.id) AS status_history,
  (SELECT json_group_array(json_object('seq', a.seq, 'at', a.at, 'assigneeId', a.assignee_id, 'actor', a.actor)) FROM inquiry_assignments a WHERE a.inquiry_id = i.id) AS assignments,
  (SELECT json_group_array(json_object('seq', n.seq, 'id', n.id, 'at', n.at, 'authorId', n.author_id, 'text', n.text)) FROM inquiry_notes n WHERE n.inquiry_id = i.id) AS notes
FROM inquiries i`;

const bySeq = <T extends { seq: number }>(json: string): T[] => (JSON.parse(json) as T[]).sort((a, b) => a.seq - b.seq);

function toInquiry(row: InquiryRow): Inquiry {
  const statusHistory = bySeq<InquiryStatusEntry & { seq: number; note: string | null }>(row.status_history).map(
    ({ status, at, actor, note }): InquiryStatusEntry => ({ status, at, actor, ...(note ? { note } : {}) }),
  );
  const assignmentHistory = bySeq<InquiryAssignmentEntry & { seq: number }>(row.assignments).map(({ at, assigneeId, actor }): InquiryAssignmentEntry => ({ at, assigneeId, actor }));
  const notes = bySeq<InquiryNote & { seq: number }>(row.notes).map(({ id, at, authorId, text }): InquiryNote => ({ id, at, authorId, text }));
  return {
    ...(JSON.parse(row.payload) as Omit<Inquiry, ManagedField>),
    id: row.id,
    number: row.number,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    rev: row.rev,
    status: row.status as Inquiry["status"],
    statusHistory,
    agentRefs: JSON.parse(row.agent_refs) as InquiryAgentRefs,
    // as in the file store: the assignee fields exist only once the panel has touched them
    ...(row.assignee_id !== null || assignmentHistory.length ? { assigneeId: row.assignee_id } : {}),
    ...(assignmentHistory.length ? { assignmentHistory } : {}),
    ...(notes.length ? { notes } : {}),
    idempotencyKey: row.idempotency_key,
  };
}

/** the fields kept in columns or in their own tables; the rest of the inquiry is the `payload` document */
type ManagedField = "id" | "number" | "createdAt" | "updatedAt" | "rev" | "status" | "statusHistory" | "agentRefs" | "assigneeId" | "assignmentHistory" | "notes" | "idempotencyKey";

const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Sofia", year: "numeric", month: "2-digit", day: "2-digit" });
/** YYYY-MM-DD in Sofia: the same day the admin date filter compares (admin-list.ts) */
const sofiaDay = (iso: string) => dayFormat.format(new Date(iso));

const ACTIVE_SQL = "i.status IN ('new', 'seen', 'claimed', 'offer_created')";

export function createD1InquiryStore(db: D1Database, clock: () => Date = () => new Date()): InquiryStore {
  const token = () => crypto.randomUUID();
  const selectById = (id: string) => db.prepare(`${SELECT_INQUIRY} WHERE i.id = ?1`).bind(id);
  const lastRow = (results: { results: unknown[] }[]) => (results[results.length - 1].results[0] as InquiryRow | undefined) ?? null;

  const insertHistory = (id: string, entry: InquiryStatusEntry, write: string) =>
    db
      .prepare(
        `INSERT INTO inquiry_status_history (inquiry_id, status, at, actor, note)
         SELECT ?1, ?2, ?3, ?4, ?5 WHERE EXISTS (SELECT 1 FROM inquiries WHERE id = ?1 AND last_write = ?6)`,
      )
      .bind(id, entry.status, entry.at, entry.actor, entry.note ?? null, write);

  const insertAssignment = (id: string, entry: InquiryAssignmentEntry, write: string) =>
    db
      .prepare(
        `INSERT INTO inquiry_assignments (inquiry_id, at, assignee_id, actor)
         SELECT ?1, ?2, ?3, ?4 WHERE EXISTS (SELECT 1 FROM inquiries WHERE id = ?1 AND last_write = ?5)`,
      )
      .bind(id, entry.at, entry.assigneeId, entry.actor, write);

  return {
    kind: "d1",

    async create(inquiry): Promise<CreateResult> {
      const { id, createdAt, updatedAt, status, statusHistory, agentRefs, assigneeId, assignmentHistory, notes, idempotencyKey, ...payload } = inquiry;
      const year = inquiryYear(createdAt);
      const write = token();
      const fresh = "NOT EXISTS (SELECT 1 FROM inquiries WHERE idempotency_key = ?1)";
      const statements: D1PreparedStatement[] = [
        // 1. the next number for the year, only if this is not a repeated submission
        db
          .prepare(`INSERT INTO inquiry_number_counters (year, last_seq) SELECT ?2, 1 WHERE ${fresh} ON CONFLICT (year) DO UPDATE SET last_seq = last_seq + 1`)
          .bind(idempotencyKey, year),
        // 2. the next rev, under the same guard
        db.prepare(`INSERT INTO inquiry_rev_counter (id, last_rev) SELECT 1, 1 WHERE ${fresh} ON CONFLICT (id) DO UPDATE SET last_rev = last_rev + 1`).bind(idempotencyKey),
        // 3. the row, with the number and rev issued just above in this transaction (same format as number.ts)
        db
          .prepare(
            `INSERT INTO inquiries (id, number, idempotency_key, rev, created_at, created_day, updated_at, source, status, agent_refs, assignee_id, payload, last_write)
             SELECT ?2, 'Z-' || ?3 || '-' || printf('%06d', (SELECT last_seq FROM inquiry_number_counters WHERE year = ?3)), ?1,
                    (SELECT last_rev FROM inquiry_rev_counter WHERE id = 1), ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12
             WHERE ${fresh}`,
          )
          .bind(idempotencyKey, id, year, createdAt, sofiaDay(createdAt), updatedAt, payload.source, status, JSON.stringify(agentRefs ?? {}), assigneeId ?? null, JSON.stringify(payload), write),
        ...statusHistory.map((entry) => insertHistory(id, entry, write)),
        ...(assignmentHistory ?? []).map((entry) => insertAssignment(id, entry, write)),
        ...(notes ?? []).map((note) =>
          db
            .prepare(
              `INSERT INTO inquiry_notes (id, inquiry_id, at, author_id, text)
               SELECT ?1, ?2, ?3, ?4, ?5 WHERE EXISTS (SELECT 1 FROM inquiries WHERE id = ?2 AND last_write = ?6)`,
            )
            .bind(note.id, id, note.at, note.authorId, note.text, write),
        ),
        // last: the row that holds this key now (the new one, or the first one for a repeated submission)
        db.prepare(`${SELECT_INQUIRY} WHERE i.idempotency_key = ?1`).bind(idempotencyKey),
      ];
      const row = lastRow(await db.batch(statements));
      if (!row) throw new Error("inquiries-d1: create returned no row");
      return { created: row.last_write === write, inquiry: toInquiry(row) };
    },

    async getById(id) {
      const row = await selectById(id).first<InquiryRow>();
      return row ? toInquiry(row) : null;
    },

    async list(query = {}) {
      const after = decodeCursor(query.cursor);
      const limit = clampLimit(query.limit);
      // one row more than the page says whether there is a next page; `rev` has a unique index
      const { results } = await db.prepare(`${SELECT_INQUIRY} WHERE i.rev > ?1 ORDER BY i.rev LIMIT ?2`).bind(after, limit + 1).all<InquiryRow>();
      const items = results.slice(0, limit).map(toInquiry);
      return { items, cursor: encodeCursor(items.length ? items[items.length - 1].rev : after), hasMore: results.length > limit };
    },

    async updateStatus(id, to, update): Promise<StatusResult> {
      let row = await selectById(id).first<InquiryRow>();
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        if (!row) return { ok: false, reason: "not_found" };
        const current = toInquiry(row);
        const result = applyStatus(current, to, update, clock().toISOString());
        if ("illegal" in result) return { ok: false, reason: "illegal", from: current.status, to };
        if (!result.next) return { ok: true, changed: false, inquiry: current };
        const next = result.next;
        const write = token();
        const added = next.statusHistory.slice(current.statusHistory.length);
        row = lastRow(
          await db.batch([
            // the next rev, only if the row is still as it was read
            db
              .prepare(
                `INSERT INTO inquiry_rev_counter (id, last_rev) SELECT 1, 1 WHERE EXISTS (SELECT 1 FROM inquiries WHERE id = ?1 AND rev = ?2)
                 ON CONFLICT (id) DO UPDATE SET last_rev = last_rev + 1`,
              )
              .bind(id, current.rev),
            db
              .prepare(
                `UPDATE inquiries SET status = ?3, updated_at = ?4, agent_refs = ?5, rev = (SELECT last_rev FROM inquiry_rev_counter WHERE id = 1), last_write = ?6
                 WHERE id = ?1 AND rev = ?2`,
              )
              .bind(id, current.rev, next.status, next.updatedAt, JSON.stringify(next.agentRefs), write),
            ...added.map((entry) => insertHistory(id, entry, write)),
            selectById(id),
          ]),
        );
        if (row?.last_write === write) return { ok: true, changed: true, inquiry: toInquiry(row) };
        // another request changed the status first: the rule is applied again to the fresh row
      }
      throw new Error("inquiries-d1: updateStatus kept losing to concurrent writes");
    },

    async assign(id, assigneeId, update): Promise<AssignResult> {
      let row = await selectById(id).first<InquiryRow>();
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        if (!row) return { ok: false, reason: "not_found" };
        const current = toInquiry(row);
        const at = clock().toISOString();
        const result = applyAssign(current, assigneeId, update, at);
        if ("taken" in result) return { ok: false, reason: "taken", assigneeId: result.taken, inquiry: current };
        if (!result.next) return { ok: true, changed: false, inquiry: current };
        const write = token();
        row = lastRow(
          await db.batch([
            // no new rev and no updated_at: the assignee is internal to the panel. Guard: the assignee that was read.
            db.prepare("UPDATE inquiries SET assignee_id = ?2, last_write = ?3 WHERE id = ?1 AND assignee_id IS ?4").bind(id, assigneeId, write, row.assignee_id),
            insertAssignment(id, { at, assigneeId, actor: update.actor }, write),
            selectById(id),
          ]),
        );
        if (row?.last_write === write) return { ok: true, changed: true, inquiry: toInquiry(row) };
      }
      throw new Error("inquiries-d1: assign kept losing to concurrent writes");
    },

    async addNote(id, input): Promise<NoteResult> {
      const note: InquiryNote = { id: crypto.randomUUID(), at: clock().toISOString(), authorId: input.authorId, text: input.text };
      // notes are only added, so there is nothing to guard except that the inquiry exists; no new rev
      const row = lastRow(
        await db.batch([
          db
            .prepare("INSERT INTO inquiry_notes (id, inquiry_id, at, author_id, text) SELECT ?1, ?2, ?3, ?4, ?5 WHERE EXISTS (SELECT 1 FROM inquiries WHERE id = ?2)")
            .bind(note.id, id, note.at, note.authorId, note.text),
          selectById(id),
        ]),
      );
      return row ? { ok: true, inquiry: toInquiry(row), note } : { ok: false, reason: "not_found" };
    },

    async adminList(query: AdminInquiryQuery) {
      const where: string[] = [];
      const values: (string | number)[] = [];
      /** one condition; a single `?` in it is bound to `value` */
      const add = (sql: string, value?: string) => {
        if (value === undefined) return void where.push(sql);
        values.push(value);
        where.push(sql.replace("?", `?${values.length}`));
      };
      const status = query.status ?? "all";
      if (status === "active") add(ACTIVE_SQL);
      else if (status !== "all") add("i.status = ?", status);
      // overdue means still "new" (admin-list.ts); the exact deadline is checked in code below
      if (query.overdue) add("i.status = 'new'");
      if (query.assignee === "none") add("(i.assignee_id IS NULL OR i.assignee_id = '')");
      else if (query.assignee) add("i.assignee_id = ?", query.assignee);
      if (query.source) add("i.source = ?", query.source);
      if (query.from) add("i.created_day >= ?", query.from);
      if (query.to) add("i.created_day <= ?", query.to);
      const filter = where.length ? ` WHERE ${where.join(" AND ")}` : "";
      const order = " ORDER BY i.created_at DESC, i.rev DESC";
      const offset = Math.max(0, Math.floor(query.offset ?? 0));
      const limit = Math.min(200, Math.max(1, Math.floor(query.limit ?? 25)));

      if (!query.search?.trim() && !query.overdue) {
        // everything is decided by indexed columns: the page and the count come straight from the database
        const [count, page] = await db.batch<InquiryRow & { total: number }>([
          db.prepare(`SELECT COUNT(*) AS total FROM inquiries i${filter}`).bind(...values),
          db.prepare(`${SELECT_INQUIRY}${filter}${order} LIMIT ?${values.length + 1} OFFSET ?${values.length + 2}`).bind(...values, limit, offset),
        ]);
        return { rows: page.results.map(toInquiry), total: count.results[0]?.total ?? 0 };
      }
      // search (name, phone, product code, number) and the working-day deadline are the rules of admin-list.ts:
      // the database narrows by the indexed filters, the same code as the file store decides the rest
      const { results } = await db.prepare(`${SELECT_INQUIRY}${filter}${order}`).bind(...values).all<InquiryRow>();
      const rows = filterAdminInquiries(results.map(toInquiry), query);
      return { rows: rows.slice(offset, offset + limit), total: rows.length };
    },
  };
}
