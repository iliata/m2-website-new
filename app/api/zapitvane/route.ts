/**
 * POST /api/zapitvane — запитване от продукт, от „Моята стая“ или от визуализатора (Фаза 4, решение 9).
 * Без ключовете връща { demo: true } и не праща нищо.
 */
import { inquiryLive, isBot, parseInquiry, sendInquiry } from "@/lib/inquiry";

const MAX_BODY = 10_000_000;

export async function POST(req: Request) {
  const length = Number(req.headers.get("content-length") ?? 0);
  if (length > MAX_BODY) return Response.json({ ok: false, error: "tooBig" }, { status: 413 });
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, error: "bad" }, { status: 400 });
  }
  // робот → „прието“, без да се пази и праща нищо (не му казваме, че е хванат)
  if (isBot(body)) return Response.json({ ok: true });
  const parsed = parseInquiry(body);
  if (!parsed.ok) return Response.json({ ok: false, error: parsed.error }, { status: 400 });
  if (!inquiryLive()) return Response.json({ ok: true, demo: true });
  try {
    await sendInquiry(parsed.inquiry);
    return Response.json({ ok: true });
  } catch (e) {
    console.error("[zapitvane]", (e as Error).message);
    return Response.json({ ok: false, error: "send" }, { status: 502 });
  }
}
