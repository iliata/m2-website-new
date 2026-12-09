/**
 * Двете писма за едно запитване (docs/plans/email-plan.md § 1, DECISIONS.md № 36–38):
 * 1. до екипа, винаги;
 * 2. копие до клиента, само ако е оставил имейл.
 *
 * Всяко писмо е най-много веднъж: преди всичко друго се запазва ред в журнала по (запитване, вид); ако редът вече
 * има, не се прави нищо. После, по ред: копието минава предпазителя за цени и дневните тавани (броени в журнала);
 * без ключ спира тук; режимът за проба избира получателя, и чак тогава се праща. Резултатът (пратено, пропуснато с причина, грешка) се
 * записва и се вижда в панела.
 *
 * `dispatchInquiryMail` НИКОГА не хвърля грешка: вика се след като запитването е записано и отговорът към браузъра е
 * тръгнал, и не може да развали формата.
 */
import { staffMailText } from "@/content/mail";
import { customerCopy, type CopyShowroom } from "@/lib/inquiries/customer-copy";
import { sofiaMoment } from "@/lib/content/hours";
import type { Inquiry } from "@/lib/inquiries/types";
import { routeRecipient, type MailConfig } from "./config";
import { findPriceMention } from "./guard";
import { staffNotification, type RenderedMail } from "./staff";
import type { MailKind, MailLog, MailRecord, MailSender, MailSkipReason } from "./types";

export interface DispatchDeps {
  log: MailLog;
  /** null → изпращането не е включено (няма ключ); редовете се записват като пропуснати */
  sender: MailSender | null;
  config: MailConfig;
  showroom: CopyShowroom;
  siteUrl: string;
  productHref?: (code: string) => string | null;
  now?: () => Date;
}

export type DispatchOutcome = { kind: MailKind; result: "sent" | "skipped" | "failed" | "duplicate"; reason?: MailSkipReason };

/** SHA-256 на адреса с малки букви (Web Crypto: и в Node, и в Workers) */
export async function recipientKey(email: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(email.trim().toLowerCase()));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const shortError = (e: unknown) => (e instanceof Error ? e.message : String(e)).replace(/\s+/g, " ").slice(0, 300);

async function one(kind: MailKind, intended: string | null, render: () => RenderedMail, inquiry: Inquiry, deps: DispatchDeps): Promise<DispatchOutcome> {
  const now = deps.now ?? (() => new Date());
  const at = () => now().toISOString();
  const day = sofiaMoment(now()).date;
  const seq = await deps.log.claim({ inquiryId: inquiry.id, kind, day, recipientKey: await recipientKey(intended ?? ""), at: at() });
  if (seq === null) return { kind, result: "duplicate" };

  const skip = async (reason: MailSkipReason, subject?: string): Promise<DispatchOutcome> => {
    await deps.log.finish(inquiry.id, kind, { status: "skipped", reason, subject, at: at() });
    return { kind, result: "skipped", reason };
  };

  if (!intended) return skip("no_email");
  const mail = render();

  if (kind === "customer") {
    // 1. никакви цени: последната проверка върху готовия текст
    if (findPriceMention(mail.subject, mail.text, mail.html)) {
      console.error(`[mail] ${inquiry.number}: копието съдържа цена, спряно`);
      return skip("price_guard", mail.subject);
    }
    // 2. таваните за деня: по-ранните редове от същия ден в журнала
    const key = await recipientKey(intended);
    if ((await deps.log.countCustomerCopies(day, seq, key)) >= deps.config.perAddressPerDay) return skip("address_limit", mail.subject);
    if ((await deps.log.countCustomerCopies(day, seq)) >= deps.config.perDay) return skip("daily_limit", mail.subject);
  }

  // 3. без ключ не тръгва нищо (на пробния сайт това е по-важната причина от списъка за проби)
  if (!deps.sender) return skip("disabled", mail.subject);

  // 4. режимът за проба: извън https://m2-bg.com само адресите на екипа от списъка
  const route = routeRecipient(deps.config, intended);
  if (!route) return skip("test_no_allowlist", mail.subject);
  const subject = route.test ? `${staffMailText.test(intended)}${mail.subject}` : mail.subject;

  const replyTo = kind === "staff" ? (inquiry.customer.email ? { email: inquiry.customer.email, name: inquiry.customer.name.replace(/\s+/g, " ").trim().slice(0, 80) || undefined } : undefined) : deps.config.replyTo;
  try {
    const sent = await deps.sender.send({ from: deps.config.from, to: route.to, ...(replyTo ? { replyTo } : {}), subject, text: mail.text, html: mail.html, key: `${inquiry.id}:${kind}` });
    await deps.log.finish(inquiry.id, kind, { status: "sent", sentTo: route.to, subject, provider: deps.sender.name, providerId: sent.id, at: at() });
    return { kind, result: "sent" };
  } catch (e) {
    console.error(`[mail] ${inquiry.number} ${kind}: ${shortError(e)}`);
    await deps.log.finish(inquiry.id, kind, { status: "failed", sentTo: route.to, subject, provider: deps.sender.name, error: shortError(e), at: at() });
    return { kind, result: "failed" };
  }
}

export async function dispatchInquiryMail(inquiry: Inquiry, deps: DispatchDeps): Promise<DispatchOutcome[]> {
  const out: DispatchOutcome[] = [];
  const staffTo = inquiry.pro ? deps.config.staffToPro : deps.config.staffTo;
  const jobs: [MailKind, string | null, () => RenderedMail][] = [
    ["staff", staffTo, () => staffNotification(inquiry, deps.siteUrl, deps.productHref)],
    ["customer", inquiry.customer.email.trim() || null, () => customerCopy(inquiry, deps.showroom)],
  ];
  for (const [kind, to, render] of jobs) {
    try {
      out.push(await one(kind, to, render, inquiry, deps));
    } catch (e) {
      // журналът или шаблонът са отказали: писмото не е пратено, формата не се засяга
      console.error(`[mail] ${inquiry.number} ${kind}: ${shortError(e)}`);
      try {
        await deps.log.finish(inquiry.id, kind, { status: "failed", error: shortError(e), at: (deps.now ?? (() => new Date()))().toISOString() });
      } catch {
        /* журналът не отговаря: остава в конзолата */
      }
      out.push({ kind, result: "failed" });
    }
  }
  return out;
}

export type { MailRecord };
