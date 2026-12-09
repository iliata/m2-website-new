/**
 * Журналът на писмата в Cloudflare D1 (таблица `mail_log`, migrations/0002_mail.sql). Един ред на запитване и вид:
 * уникалният ключ прави второто писмо невъзможно, а дневните тавани се броят от същите редове.
 */
import type { D1Database } from "@/lib/storage/d1";
import type { MailClaim, MailKind, MailLog, MailRecord, MailSkipReason, MailStatus } from "./types";

interface Row {
  inquiry_id: string;
  kind: MailKind;
  day: string;
  status: MailStatus;
  reason: string | null;
  sent_to: string | null;
  subject: string | null;
  provider: string | null;
  provider_id: string | null;
  error: string | null;
  created_at: string;
  updated_at: string;
}

const toRecord = (r: Row): MailRecord => ({
  inquiryId: r.inquiry_id,
  kind: r.kind,
  day: r.day,
  status: r.status,
  reason: (r.reason as MailSkipReason | null) ?? null,
  sentTo: r.sent_to,
  subject: r.subject,
  provider: r.provider,
  providerId: r.provider_id,
  error: r.error,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export function createD1MailLog(db: D1Database): MailLog {
  return {
    async claim(c: MailClaim) {
      const row = await db
        .prepare(
          `INSERT INTO mail_log (inquiry_id, kind, day, recipient_key, status, created_at, updated_at)
           VALUES (?1, ?2, ?3, ?4, 'pending', ?5, ?5)
           ON CONFLICT (inquiry_id, kind) DO NOTHING
           RETURNING seq`,
        )
        .bind(c.inquiryId, c.kind, c.day, c.recipientKey, c.at)
        .first<{ seq: number }>();
      return row?.seq ?? null;
    },

    async countCustomerCopies(day, beforeSeq, recipientKey) {
      const sql = `SELECT COUNT(*) AS n FROM mail_log
        WHERE kind = 'customer' AND day = ?1 AND seq < ?2 AND status IN ('pending', 'sent')${recipientKey ? " AND recipient_key = ?3" : ""}`;
      const stmt = recipientKey ? db.prepare(sql).bind(day, beforeSeq, recipientKey) : db.prepare(sql).bind(day, beforeSeq);
      return (await stmt.first<{ n: number }>())?.n ?? 0;
    },

    async finish(inquiryId, kind, r) {
      await db
        .prepare(
          `UPDATE mail_log SET status = ?3, reason = ?4, sent_to = ?5, subject = ?6, provider = ?7, provider_id = ?8, error = ?9, updated_at = ?10
           WHERE inquiry_id = ?1 AND kind = ?2`,
        )
        .bind(inquiryId, kind, r.status, r.reason ?? null, r.sentTo ?? null, r.subject ?? null, r.provider ?? null, r.providerId ?? null, r.error ?? null, r.at)
        .run();
    },

    async list(inquiryId) {
      const { results } = await db.prepare("SELECT * FROM mail_log WHERE inquiry_id = ?1 ORDER BY seq").bind(inquiryId).all<Row>();
      return results.map(toRecord);
    },
  };
}
