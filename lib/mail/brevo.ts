/**
 * Brevo през HTTP API (`POST https://api.brevo.com/v3/smtp/email`, заглавие `api-key`): обикновен `fetch`, без
 * SMTP библиотека, затова работи и в Cloudflare Workers. Ключът е в `BREVO_API_KEY` (тайна; на Cloudflare с
 * `wrangler secret put`). Без ключ този адаптер не се създава (runtime.ts).
 *
 * Грешката съдържа само кода на отговора и кода на грешката от Brevo, никога ключа или тялото на писмото.
 */
import type { MailMessage, MailSender } from "./types";

export const BREVO_ENDPOINT = "https://api.brevo.com/v3/smtp/email";
const TIMEOUT_MS = 10_000;

export interface BrevoOptions {
  apiKey: string;
  fetch?: typeof fetch;
}

export function createBrevoSender({ apiKey, fetch: doFetch = globalThis.fetch }: BrevoOptions): MailSender {
  return {
    name: "brevo",
    async send(m: MailMessage) {
      const res = await doFetch(BREVO_ENDPOINT, {
        method: "POST",
        headers: { "api-key": apiKey, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          sender: { email: m.from.email, ...(m.from.name ? { name: m.from.name } : {}) },
          to: [{ email: m.to }],
          ...(m.replyTo ? { replyTo: { email: m.replyTo.email, ...(m.replyTo.name ? { name: m.replyTo.name } : {}) } } : {}),
          subject: m.subject,
          htmlContent: m.html,
          textContent: m.text,
          // видимо в журнала на Brevo: кое запитване и кое писмо
          tags: [m.key.split(":")[1] ?? "mail"],
          headers: { "X-M2-Mail-Key": m.key },
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { code?: unknown } | null;
        const code = typeof body?.code === "string" ? ` ${body.code.slice(0, 60)}` : "";
        throw new Error(`brevo ${res.status}${code}`);
      }
      const body = (await res.json().catch(() => null)) as { messageId?: unknown } | null;
      return typeof body?.messageId === "string" ? { id: body.messageId } : {};
    },
  };
}
