/**
 * Журналът на писмата във файл: само за разработка и проверки (`.admin-local/mail-log.json` или `MAIL_LOG_FILE`).
 * Същото поведение като d1-log.ts; записите са последователни в рамките на един процес.
 */
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { MailClaim, MailLog, MailRecord } from "./types";

interface Stored extends MailRecord {
  seq: number;
  recipientKey: string;
}

interface Data {
  lastSeq: number;
  rows: Stored[];
}

export const defaultMailLogFile = () => process.env.MAIL_LOG_FILE || path.join(process.cwd(), ".admin-local", "mail-log.json");

export function createFileMailLog(file: string = defaultMailLogFile()): MailLog {
  let queue: Promise<unknown> = Promise.resolve();
  const read = async (): Promise<Data> => {
    try {
      return JSON.parse(await readFile(file, "utf8")) as Data;
    } catch {
      return { lastSeq: 0, rows: [] };
    }
  };
  const write = async (data: Data) => {
    await mkdir(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    await writeFile(tmp, JSON.stringify(data, null, 1));
    await rename(tmp, file);
  };
  /** една операция наведнъж в този процес */
  const serial = <T>(task: () => Promise<T>): Promise<T> => {
    const next = queue.then(task, task);
    queue = next.catch(() => undefined);
    return next;
  };

  return {
    claim: (c: MailClaim) =>
      serial(async () => {
        const data = await read();
        if (data.rows.some((r) => r.inquiryId === c.inquiryId && r.kind === c.kind)) return null;
        const seq = data.lastSeq + 1;
        data.lastSeq = seq;
        data.rows.push({ seq, inquiryId: c.inquiryId, kind: c.kind, day: c.day, recipientKey: c.recipientKey, status: "pending", reason: null, sentTo: null, subject: null, provider: null, providerId: null, error: null, createdAt: c.at, updatedAt: c.at });
        await write(data);
        return seq;
      }),

    countCustomerCopies: (day, beforeSeq, recipientKey) =>
      serial(async () =>
        (await read()).rows.filter((r) => r.kind === "customer" && r.day === day && r.seq < beforeSeq && (r.status === "pending" || r.status === "sent") && (!recipientKey || r.recipientKey === recipientKey)).length,
      ),

    finish: (inquiryId, kind, r) =>
      serial(async () => {
        const data = await read();
        const row = data.rows.find((x) => x.inquiryId === inquiryId && x.kind === kind);
        if (!row) return;
        Object.assign(row, { status: r.status, reason: r.reason ?? null, sentTo: r.sentTo ?? null, subject: r.subject ?? null, provider: r.provider ?? null, providerId: r.providerId ?? null, error: r.error ?? null, updatedAt: r.at });
        await write(data);
      }),

    list: (inquiryId) =>
      serial(async () =>
        (await read()).rows
          .filter((r) => r.inquiryId === inquiryId)
          .sort((a, b) => a.seq - b.seq)
          .map(({ seq: _seq, recipientKey: _key, ...record }) => record),
      ),
  };
}
