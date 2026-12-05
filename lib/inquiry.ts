/**
 * Запитванията (Фаза 4, решение 9). Всяко запитване се пази в Supabase Storage (ЕС, частно хранилище „zapitvania“:
 * inquiry.json + картинките) и се праща по имейл през Brevo. Без четирите ключа (docs/ACCOUNTS.md) нищо не се праща:
 * формата е „Демо“. Тук няма нищо от Anthropic / Claude API.
 */
import "server-only";
import { site } from "@/content/site";
import { MAX_INQUIRY_PICTURES } from "@/content/my-room";

export interface InquiryProduct {
  name: string;
  code?: string;
  href?: string;
}

export interface Inquiry {
  name: string;
  phone: string;
  email: string;
  area: string;
  message: string;
  products: InquiryProduct[];
  /** JPEG като data: адреси; само ако посетителят е отметнал „Прикачете картинките“ (решение 10) */
  pictures: string[];
  /** „За професионалисти“ → contract@m2-bg.com */
  pro: boolean;
  /** откъде е изпратено (адресът на страницата) */
  page: string;
}

export const BUCKET = "zapitvania";
export const MAX_PICTURES = MAX_INQUIRY_PICTURES;
const MAX_PICTURE_BYTES = 1_500_000;
const JPEG = "data:image/jpeg;base64,";

/**
 * Скритото поле срещу роботи (преглед В8): човек не го вижда и не го попълва. Ограничението на броя заявки
 * (Cloudflare Turnstile или подобно) е задача за пускането на живо — DECISIONS.md.
 */
export const HONEYPOT = "website";

export function isBot(body: unknown): boolean {
  if (!body || typeof body !== "object") return false;
  const v = (body as Record<string, unknown>)[HONEYPOT];
  return typeof v === "string" && v.trim() !== "";
}

/** Наистина ли е JPEG: първите байтове са FF D8 FF, а не само „data:image/jpeg“ отпред */
function isJpeg(dataUrl: string): boolean {
  const head = Buffer.from(dataUrl.slice(JPEG.length, JPEG.length + 4), "base64");
  return head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
}

const env = () => ({
  url: process.env.SUPABASE_URL?.replace(/\/$/, ""),
  key: process.env.SUPABASE_SECRET_KEY,
  brevo: process.env.BREVO_API_KEY,
  from: process.env.MAIL_FROM,
});

/** Включено ли е изпращането (всичките четири ключа са в .env.local) */
export function inquiryLive(): boolean {
  const e = env();
  return !!(e.url && e.key && e.brevo && e.from);
}

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export type ParseResult = { ok: true; inquiry: Inquiry } | { ok: false; error: "contact" | "email" | "tooBig" | "bad" };

/** Проверка на това, което идва от браузъра */
export function parseInquiry(body: unknown): ParseResult {
  if (!body || typeof body !== "object") return { ok: false, error: "bad" };
  const b = body as Record<string, unknown>;
  const inquiry: Inquiry = {
    name: str(b.name, 120),
    phone: str(b.phone, 40),
    email: str(b.email, 160),
    area: str(b.area, 20),
    message: str(b.message, 4000),
    products: (Array.isArray(b.products) ? b.products : []).slice(0, 60).flatMap((p) => {
      if (!p || typeof p !== "object") return [];
      const o = p as Record<string, unknown>;
      const name = str(o.name, 200);
      return name ? [{ name, code: str(o.code, 60) || undefined, href: str(o.href, 300) || undefined }] : [];
    }),
    pictures: (Array.isArray(b.pictures) ? b.pictures : []).filter((x): x is string => typeof x === "string"),
    pro: b.pro === true,
    page: str(b.page, 300),
  };
  if (!inquiry.phone && !inquiry.email) return { ok: false, error: "contact" };
  if (inquiry.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inquiry.email)) return { ok: false, error: "email" };
  if (inquiry.pictures.length > MAX_PICTURES) return { ok: false, error: "tooBig" };
  for (const p of inquiry.pictures) {
    if (!p.startsWith(JPEG) || !isJpeg(p)) return { ok: false, error: "bad" };
    if (((p.length - JPEG.length) * 3) / 4 > MAX_PICTURE_BYTES) return { ok: false, error: "tooBig" };
  }
  return { ok: true, inquiry };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function inquiryEmailHtml(q: Inquiry, siteUrl: string): string {
  const row = (k: string, v: string) => (v ? `<tr><td style="padding:4px 16px 4px 0">${esc(k)}</td><td>${esc(v)}</td></tr>` : "");
  const products = q.products
    .map((p) => {
      const href = p.href ? new URL(p.href, siteUrl).toString() : "";
      const name = esc(p.name) + (p.code ? ` (${esc(p.code)})` : "");
      return `<li>${href ? `<a href="${esc(href)}">${name}</a>` : name}</li>`;
    })
    .join("");
  return `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5">
<p>Ново запитване от сайта.</p>
<table>${row("Име", q.name)}${row("Телефон", q.phone)}${row("Имейл", q.email)}${row("Квадратура", q.area ? `${q.area} м²` : "")}${row("Страница", q.page)}</table>
${products ? `<p><b>Продукти</b></p><ul>${products}</ul>` : ""}
${q.message ? `<p><b>Съобщение</b></p><p>${esc(q.message).replace(/\n/g, "<br>")}</p>` : ""}
${q.pictures.length ? `<p>Картинки от визуализатора: ${q.pictures.length} (прикачени).</p>` : ""}
</div>`;
}

/** Пази и праща. Хвърля грешка, ако някоя от услугите откаже. */
export async function sendInquiry(q: Inquiry): Promise<void> {
  const e = env();
  if (!e.url || !e.key || !e.brevo || !e.from) throw new Error("not configured");
  const now = new Date();
  const id = `${now.toISOString().replace(/[:.]/g, "-")}-${Math.random().toString(36).slice(2, 8)}`;
  const folder = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${id}`;
  const to = q.pro ? site.inquiryEmail.pro : site.inquiryEmail.default;

  // 1. Supabase Storage: първо пазим, за да не се изгуби нищо, дори ако имейлът не стигне
  const put = async (name: string, body: BodyInit, type: string) => {
    const r = await fetch(`${e.url}/storage/v1/object/${BUCKET}/${folder}/${name}`, {
      method: "POST",
      headers: { apikey: e.key!, Authorization: `Bearer ${e.key}`, "Content-Type": type },
      body,
    });
    if (!r.ok) throw new Error(`supabase ${r.status}: ${await r.text()}`);
  };
  const pictures = q.pictures.map((p) => Buffer.from(p.slice(JPEG.length), "base64"));
  await put("inquiry.json", JSON.stringify({ ...q, pictures: pictures.length, to, receivedAt: now.toISOString() }, null, 1), "application/json");
  for (const [i, buf] of pictures.entries()) await put(`kartinka-${i + 1}.jpg`, new Uint8Array(buf), "image/jpeg");

  // 2. Brevo: имейлът до офиса; „Отговор“ отива направо при клиента
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://m2-bg.com";
  const r = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": e.brevo, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      sender: { email: e.from, name: "Сайт М2 Флорингс" },
      to: [{ email: to }],
      ...(q.email ? { replyTo: { email: q.email, name: q.name || q.email } } : {}),
      subject: `Запитване от сайта${q.name ? `: ${q.name}` : ""}${q.products.length ? ` (${q.products.length} продукта)` : ""}`,
      htmlContent: inquiryEmailHtml(q, siteUrl),
      ...(pictures.length
        ? { attachment: pictures.map((b, i) => ({ name: `kartinka-${i + 1}.jpg`, content: b.toString("base64") })) }
        : {}),
    }),
  });
  if (!r.ok) throw new Error(`brevo ${r.status}: ${await r.text()}`);
}
