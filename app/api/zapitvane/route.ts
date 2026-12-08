/**
 * POST /api/zapitvane — запитване от продукт, от „Моята стая“ или от визуализатора (Фаза 4, решение 9).
 * Без ключовете връща { demo: true } и не праща нищо.
 *
 * Всяко прието запитване първо става един нормализиран запис през `captureInquiry` (lib/inquiries/capture.ts):
 * ограничение по адрес, скрито поле, проверка по полета, ключ срещу повторно изпращане. При разработка записът
 * отива във файла `.admin-local/inquiries.json`; в продукционна сборка още няма хранилище (lib/inquiries/runtime.ts)
 * и важат само проверките. Старият път с ключовете (lib/inquiry.ts) не е променен.
 */
import { inquiryLive, parseInquiry, sendInquiry } from "@/lib/inquiry";
import { captureInquiry, checkSubmission } from "@/lib/inquiries/capture";
import { clientIp } from "@/lib/inquiries/rate-limit";
import { captureDeps, inquiryLimiter } from "@/lib/inquiries/runtime";
import type { FieldErrors } from "@/lib/inquiries/validate";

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

  const live = inquiryLive();
  // id и номерът за клиента (Z-2026-000123) има само когато има хранилище; иначе формата показва „прието“ без номер
  const ref = result.kind === "valid" ? {} : { id: result.inquiry.id, number: result.inquiry.number };
  // същият ключ втори път: връща се първият запис (със същия номер) и нищо не се праща отново
  if (result.kind === "duplicate") return Response.json({ ok: true, ...ref, duplicate: true, ...(live ? {} : { demo: true }) });
  if (!live) return Response.json({ ok: true, demo: true, ...ref });
  const parsed = parseInquiry(body);
  if (!parsed.ok) return Response.json({ ok: false, error: parsed.error }, { status: 400 });
  try {
    await sendInquiry(parsed.inquiry);
    return Response.json({ ok: true, ...ref });
  } catch (e) {
    console.error("[zapitvane]", (e as Error).message);
    return Response.json({ ok: false, error: "send" }, { status: 502 });
  }
}
