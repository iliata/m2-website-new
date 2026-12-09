/**
 * Настройките на пощата (`.env.example`): адресите и списъкът за проби. Всички адреси имат стойности по
 * подразбиране от content/mail.ts (DECISIONS.md № 37, временни до потвърждение от собственика).
 *
 * Режим за проба: писмата тръгват наистина САМО когато сайтът е на `https://m2-bg.com` (адресът на заявката). На всеки
 * друг адрес (пробният `*.workers.dev`, localhost) писма получават само адресите от `MAIL_ALLOWLIST`: писмо до друг
 * адрес отива на първия адрес от списъка с „[ПРОБА] за: <истинския получател>“ в темата; без списък не тръгва нищо.
 */
import { mailDefaults } from "@/content/mail";
import type { MailAddress } from "./types";

export interface MailConfig {
  /** true само на https://m2-bg.com */
  live: boolean;
  from: MailAddress;
  replyTo: MailAddress;
  staffTo: string;
  staffToPro: string;
  /** адресите на екипа за проби, с малки букви */
  allowlist: string[];
  perAddressPerDay: number;
  perDay: number;
}

const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;
const addr = (v: string | undefined, fallback: string) => (v && EMAIL.test(v.trim()) ? v.trim() : fallback);

export function readMailConfig(env: Record<string, string | undefined>, origin: string | null): MailConfig {
  let host: string | null = null;
  try {
    host = origin ? new URL(origin).origin : null;
  } catch {
    host = null;
  }
  return {
    live: host === mailDefaults.liveOrigin,
    from: { email: addr(env.MAIL_FROM, mailDefaults.from.email), name: env.MAIL_FROM_NAME?.trim() || mailDefaults.from.name },
    replyTo: { email: addr(env.MAIL_REPLY_TO, mailDefaults.replyTo.email), name: mailDefaults.replyTo.name },
    staffTo: addr(env.MAIL_STAFF_TO, mailDefaults.staffTo),
    staffToPro: addr(env.MAIL_STAFF_TO_PRO, mailDefaults.staffToPro),
    allowlist: (env.MAIL_ALLOWLIST ?? "")
      .split(/[,;\s]+/)
      .map((s) => s.trim().toLowerCase())
      .filter((s) => EMAIL.test(s)),
    perAddressPerDay: mailDefaults.perAddressPerDay,
    perDay: mailDefaults.perDay,
  };
}

/** Къде отива писмото: истинският адрес (на живо или ако е в списъка), първият от списъка (проба) или никъде */
export function routeRecipient(config: MailConfig, intended: string): { to: string; test: boolean } | null {
  if (config.live) return { to: intended, test: false };
  if (config.allowlist.includes(intended.trim().toLowerCase())) return { to: intended, test: false };
  return config.allowlist.length ? { to: config.allowlist[0], test: true } : null;
}
