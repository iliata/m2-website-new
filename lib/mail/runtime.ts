/**
 * Пощата на работещия сайт: кой журнал, кой доставчик и кога се праща.
 *
 * - Журналът: D1 на Cloudflare (`mail_log`), иначе файл при разработка; в продукционна сборка без D1 няма журнал и не
 *   се праща нищо (без журнал няма защита от второ писмо).
 * - Доставчикът: Brevo, само ако е зададен `BREVO_API_KEY`. Без ключ при разработка писмата отиват в местната
 *   пощенска кутия (`.admin-local/mail-outbox/`); без ключ на Cloudflare не се праща нищо и в панела пише защо.
 * - Кога: след като запитването е записано и отговорът към браузъра е тръгнал (`after` от Next, на Cloudflare
 *   `waitUntil`). Формата не чака писмата и не зависи от тях.
 */
import "server-only";
import { after } from "next/server";
import { catalog } from "@/lib/catalog";
import { CategoryTree, seriesHref } from "@/lib/catalog/routes";
import { addressLine, location, mainPhone } from "@/lib/content";
import type { Inquiry } from "@/lib/inquiries/types";
import { d1FromEnv } from "@/lib/storage/d1";
import { createBrevoSender } from "./brevo";
import { readMailConfig } from "./config";
import { createD1MailLog } from "./d1-log";
import { dispatchInquiryMail } from "./dispatch";
import { createFileMailLog } from "./file-log";
import { createOutboxSender } from "./outbox";
import type { MailLog, MailSender } from "./types";

/** Има ли ключ за Brevo: тогава писмата могат да тръгнат (на https://m2-bg.com или до адресите за проби) */
export const mailConfigured = () => !!process.env.BREVO_API_KEY?.trim();

let fileLog: MailLog | undefined;

export function getMailLog(): MailLog | null {
  const db = d1FromEnv();
  if (db) return createD1MailLog(db);
  if (process.env.NODE_ENV === "production") return null;
  return (fileLog ??= createFileMailLog());
}

function getSender(): MailSender | null {
  const key = process.env.BREVO_API_KEY?.trim();
  if (key) return createBrevoSender({ apiKey: key });
  // местната пощенска кутия: само извън Cloudflare и извън продукционна сборка (там няма файлова система)
  if (!d1FromEnv() && process.env.NODE_ENV !== "production") return createOutboxSender();
  return null;
}

/** Адресите на продуктите в писмото до екипа: по кода, само проверените, едно парче от каталога на код */
async function productLinks(inquiry: Inquiry): Promise<(code: string) => string | null> {
  const codes = [...new Set(inquiry.items.filter((i) => i.verified && i.productCode).map((i) => i.productCode!))].slice(0, 40);
  if (!codes.length) return () => null;
  const tree = new CategoryTree(await catalog.categories());
  const found = await Promise.all(codes.map(async (code) => [code, await catalog.findByCode(code)] as const));
  const map = new Map(found.flatMap(([code, hit]) => (hit ? [[code, seriesHref(hit.series, tree, hit.variant)] as const] : [])));
  return (code) => map.get(code) ?? null;
}

/** Праща двете писма за това запитване. Не хвърля грешка. */
export async function sendInquiryMail(inquiry: Inquiry, origin: string | null): Promise<void> {
  try {
    const log = getMailLog();
    if (!log) return;
    const config = readMailConfig(process.env, origin);
    const [showroom, productHref] = await Promise.all([location("showroom"), productLinks(inquiry).catch(() => () => null)]);
    const siteUrl = config.live ? "https://m2-bg.com" : origin ?? process.env.NEXT_PUBLIC_SITE_URL ?? "https://m2-bg.com";
    await dispatchInquiryMail(inquiry, {
      log,
      sender: getSender(),
      config,
      showroom: { name: showroom.name, address: addressLine(showroom), phone: mainPhone(showroom).display, email: showroom.emails[0] ?? null },
      siteUrl,
      productHref,
    });
  } catch (e) {
    console.error("[mail]", (e as Error).message);
  }
}

/** След отговора към браузъра; извън заявка (тестове, скриптове) веднага, без да се чака */
export function scheduleInquiryMail(inquiry: Inquiry, origin: string | null): void {
  const task = () => sendInquiryMail(inquiry, origin);
  try {
    after(task);
  } catch {
    void task();
  }
}
