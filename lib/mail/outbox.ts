/**
 * Местната „пощенска кутия“ за разработка: нищо не излиза от компютъра. Всяко писмо става два файла в
 * `.admin-local/mail-outbox/` (или `MAIL_OUTBOX_DIR`): `<време>-<номер>-<вид>.json` (от, до, отговор до, тема, текст)
 * и `.html` със същото име, за преглед в браузъра. Папката не е в git.
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { MailMessage, MailSender } from "./types";

export const defaultOutboxDir = () => process.env.MAIL_OUTBOX_DIR || path.join(process.cwd(), ".admin-local", "mail-outbox");

/** съдържанието на `.json` файла */
export interface OutboxEntry {
  at: string;
  key: string;
  from: MailMessage["from"];
  to: string;
  replyTo?: MailMessage["replyTo"];
  subject: string;
  text: string;
  html: string;
}

let counter = 0;

export function createOutboxSender(dir: string = defaultOutboxDir(), now: () => Date = () => new Date()): MailSender {
  return {
    name: "outbox",
    async send(m: MailMessage) {
      await mkdir(dir, { recursive: true });
      const at = now().toISOString();
      const id = `${at.replace(/[:.]/g, "-")}-${String(++counter).padStart(4, "0")}-${m.key.replace(/[^\w-]+/g, "_")}`;
      const entry: OutboxEntry = { at, key: m.key, from: m.from, to: m.to, ...(m.replyTo ? { replyTo: m.replyTo } : {}), subject: m.subject, text: m.text, html: m.html };
      await writeFile(path.join(dir, `${id}.json`), JSON.stringify(entry, null, 1));
      await writeFile(path.join(dir, `${id}.html`), `<!doctype html><meta charset="utf-8"><title>${m.subject.replace(/</g, "&lt;")}</title>${m.html}`);
      return { id };
    },
  };
}
