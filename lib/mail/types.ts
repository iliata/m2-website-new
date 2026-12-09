/**
 * Изпращането на имейли от сайта (docs/plans/email-plan.md, DECISIONS.md № 36–38). Общият интерфейс: днес Brevo
 * (`brevo.ts`) и местна „пощенска кутия“ за разработка (`outbox.ts`); по-късно може Cloudflare Email Service.
 *
 * Без Node и без Next: модулът се ползва и в Worker-а.
 */

/** Двете писма на запитване */
export type MailKind = "staff" | "customer";

export interface MailAddress {
  email: string;
  name?: string;
}

/** Готовото писмо: съдържанието е изрисувано, получателят е окончателен (след режима за проба) */
export interface MailMessage {
  from: MailAddress;
  to: string;
  replyTo?: MailAddress;
  subject: string;
  text: string;
  html: string;
  /** за проследяване в журнала на доставчика: `<id на запитването>:<вид>` */
  key: string;
}

export interface MailSender {
  /** за журнала: `brevo`, `outbox` */
  readonly name: string;
  /** хвърля грешка, ако доставчикът откаже; връща номера на писмото при доставчика, ако го има */
  send(message: MailMessage): Promise<{ id?: string }>;
}

/**
 * Защо писмо не е тръгнало:
 * - `no_email`: клиентът не е оставил имейл (само за копието);
 * - `disabled`: изпращането не е включено (няма ключ);
 * - `price_guard`: в копието има знак за валута или дума за цена;
 * - `address_limit`: 3 копия до този адрес днес;
 * - `daily_limit`: 150 копия до клиенти днес;
 * - `test_no_allowlist`: режим за проба без адреси за проби.
 */
export type MailSkipReason = "no_email" | "disabled" | "price_guard" | "address_limit" | "daily_limit" | "test_no_allowlist";

export type MailStatus = "pending" | "sent" | "failed" | "skipped";

/** Един ред от журнала: едно писмо от един вид за едно запитване */
export interface MailRecord {
  inquiryId: string;
  kind: MailKind;
  day: string;
  status: MailStatus;
  reason: MailSkipReason | null;
  /** къде наистина отиде (в режим за проба: адресът на екипа) */
  sentTo: string | null;
  subject: string | null;
  provider: string | null;
  providerId: string | null;
  /** кратко описание на грешката, без ключове */
  error: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MailClaim {
  inquiryId: string;
  kind: MailKind;
  day: string;
  /** SHA-256 на адреса с малки букви */
  recipientKey: string;
  at: string;
}

/** Журналът на писмата: в D1 на Cloudflare, във файл при разработка */
export interface MailLog {
  /**
   * Запазва реда за това запитване и вид. Връща поредния номер, ако редът е нов, и null, ако вече има такъв
   * (писмото е пратено или пропуснато преди): тогава не се прави нищо.
   */
  claim(claim: MailClaim): Promise<number | null>;
  /**
   * Колко копия до клиенти от този ден са преди реда `beforeSeq` и не са пропуснати или неуспешни (чакат или са
   * пратени); с `recipientKey` само до този адрес. Броят се само по-ранните редове, затова при две едновременни
   * заявки печели по-ранната.
   */
  countCustomerCopies(day: string, beforeSeq: number, recipientKey?: string): Promise<number>;
  finish(inquiryId: string, kind: MailKind, result: { status: Exclude<MailStatus, "pending">; reason?: MailSkipReason; sentTo?: string; subject?: string; provider?: string; providerId?: string; error?: string; at: string }): Promise<void>;
  list(inquiryId: string): Promise<MailRecord[]>;
}
