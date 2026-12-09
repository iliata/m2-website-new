/**
 * POST /api/zapitvane — запитване от продукт, от „Моята стая“ или от визуализатора (Фаза 4, решение 9).
 *
 * Всяко прието запитване първо става един нормализиран запис през `captureInquiry` (lib/inquiries/capture.ts):
 * ограничение по адрес, скрито поле, проверка по полета, ключ срещу повторно изпращане. При разработка записът
 * отива във файла `.admin-local/inquiries.json`, на Cloudflare в D1 (lib/inquiries/runtime.ts).
 *
 * Имейлите (DECISIONS.md № 36–38): след записа, без да се чакат, тръгват писмото до екипа и копието до клиента
 * (lib/mail/). Отговорът към браузъра не зависи от тях. Без ключ за Brevo отговорът носи `demo: true`.
 */
import { captureInquiry, checkSubmission } from "@/lib/inquiries/capture";
import { clientIp } from "@/lib/inquiries/rate-limit";
import { captureDeps, inquiryLimiter } from "@/lib/inquiries/runtime";
import type { FieldErrors } from "@/lib/inquiries/validate";
import { mailConfigured, scheduleInquiryMail } from "@/lib/mail/runtime";

const MAX_BODY = 10_000_000;

/** Старите кодове на грешките, които формата вече познава; подробностите са във `fields` */
function legacyError(fields: FieldErrors): string {
  if (fields.contact) return "contact";
  if (fields.pictures) return fields.pictures === "tooBig" ? "tooBig" : "bad";
  if (fields.email === "invalid") return "email";
  return "invalid";
}

export async function POST(req: Request) {
  const length = Number(req.headers.get("content-length") ?? 0);
  if (length > MAX_BODY) return Response.json({ ok: false, error: "tooBig" }, { status: 413 });
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, error: "bad" }, { status: 400 });
  }
  const ctx = { ip: clientIp(req.headers) };
  const deps = captureDeps();
  let result;
  try {
    result = deps ? await captureInquiry(body, ctx, deps) : await checkSubmission(body, ctx, inquiryLimiter);
  } catch (e) {
    console.error("[zapitvane] store", (e as Error).message);
    return Response.json({ ok: false, error: "send" }, { status: 500 });
  }
  if (result.kind === "rate_limited") {
    return Response.json({ ok: false, error: "rate" }, { status: 429, headers: { "Retry-After": String(result.retryAfterSec) } });
  }
  // робот → „прието“, без да се пази и праща нищо (не му казваме, че е хванат)
  if (result.kind === "bot") return Response.json({ ok: true });
  if (result.kind === "invalid") return Response.json({ ok: false, error: legacyError(result.fields), fields: result.fields }, { status: 400 });

  const live = mailConfigured();
  // id и номерът за клиента (Z-2026-000123) има само когато има хранилище; иначе формата показва „прието“ без номер
  const ref = result.kind === "valid" ? {} : { id: result.inquiry.id, number: result.inquiry.number };
  const demo = live ? {} : { demo: true };
  // същият ключ втори път: връща се първият запис (със същия номер) и писмата не тръгват отново
  if (result.kind === "duplicate") return Response.json({ ok: true, ...ref, duplicate: true, ...demo });
  // ново запитване: писмата тръгват след отговора, най-много по веднъж (lib/mail/dispatch.ts)
  if (result.kind === "created") scheduleInquiryMail(result.inquiry, originOf(req));
  return Response.json({ ok: true, ...ref, ...demo });
}

/** Адресът на сайта от заявката: от него зависи дали писмата тръгват наистина (само https://m2-bg.com) */
function originOf(req: Request): string | null {
  try {
    return new URL(req.url).origin;
  } catch {
    return null;
  }
}
