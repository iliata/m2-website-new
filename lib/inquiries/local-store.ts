/**
 * Хранилището за разработка: един JSON файл (по подразбиране `.admin-local/inquiries.json`; папката не влиза в git).
 * Същият подход като локалното хранилище на панела (lib/admin/store/local.ts): всяка промяна минава под ключалка
 * (в процеса и между процесите), чете файла наново и записва атомарно (временен файл + преименуване). Така
 * „един ключ → един запис“ важи и при две едновременни заявки.
 *
 * Само за разработка и тестове. За истинския сайт няма изпълнение, докато не се реши къде е базата
 * (lib/inquiries/runtime.ts го пази затворено).
 */
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { filterAdminInquiries } from "./admin-list";
import { issueInquiryNumber, noteInquiryNumber, type NumberCounters } from "./number";
import { applyAssign, applyStatus, clampLimit, decodeCursor, encodeCursor, type AssignResult, type CreateResult, type InquiryStore, type NoteResult, type StatusResult } from "./store";
import type { Inquiry, InquiryNote } from "./types";

interface LocalInquiryData {
  format: 1;
  /** последният издаден `rev` */
  lastRev: number;
  /** броячите на номерата за клиента по години (number.ts) */
  numbers: NumberCounters;
  inquiries: Inquiry[];
}

const empty = (): LocalInquiryData => ({ format: 1, lastRev: 0, numbers: {}, inquiries: [] });

/**
 * Запис отпреди номерата получава номер по реда на създаването си. Резултатът е един и същ при всяко четене на
 * същия файл, а първото записване го запазва.
 */
function withNumbers(data: LocalInquiryData): LocalInquiryData {
  const numbers: NumberCounters = { ...data.numbers };
  for (const i of data.inquiries) if (i.number) noteInquiryNumber(numbers, i.number);
  const inquiries = data.inquiries.map((i) => (i.number ? i : { ...i, number: issueInquiryNumber(numbers, i.createdAt) }));
  return { ...data, numbers, inquiries };
}

export const defaultInquiryFile = () => process.env.INQUIRY_LOCAL_STORE || path.join(process.cwd(), ".admin-local", "inquiries.json");

const queues = new Map<string, Promise<unknown>>();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function crossProcessLock(file: string): Promise<() => Promise<void>> {
  const dir = `${file}.lock`;
  await mkdir(path.dirname(file), { recursive: true });
  for (let i = 0; ; i++) {
    try {
      await mkdir(dir);
      return () => rm(dir, { recursive: true, force: true });
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "EEXIST") throw err;
      // остаряла ключалка (процесът е спрял по средата): маха се след 10 s
      try {
        const s = await stat(dir);
        if (Date.now() - s.mtimeMs > 10_000) await rm(dir, { recursive: true, force: true });
      } catch {}
      if (i > 400) throw new Error("inquiries-local: хранилището е заключено");
      await sleep(5 + Math.random() * 20);
    }
  }
}

function serialized<T>(file: string, fn: () => Promise<T>): Promise<T> {
  const prev = queues.get(file) ?? Promise.resolve();
  const run = prev.then(async () => {
    const release = await crossProcessLock(file);
    try {
      return await fn();
    } finally {
      await release();
    }
  });
  queues.set(file, run.catch(() => undefined));
  return run;
}

async function readData(file: string): Promise<LocalInquiryData> {
  try {
    return withNumbers({ ...empty(), ...(JSON.parse(await readFile(file, "utf8")) as LocalInquiryData) });
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return empty();
    throw err;
  }
}

async function writeData(file: string, data: LocalInquiryData): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${randomUUID()}.tmp`;
  await writeFile(tmp, JSON.stringify(data, null, 1), "utf8");
  // Windows: преименуването понякога се отказва за миг, ако антивирусът чете файла
  for (let i = 0; ; i++) {
    try {
      await rename(tmp, file);
      return;
    } catch (err) {
      if (i > 20) throw err;
      await sleep(15);
    }
  }
}

export function createLocalInquiryStore(file: string = defaultInquiryFile(), clock: () => Date = () => new Date()): InquiryStore {
  const mutate = <T>(fn: (data: LocalInquiryData) => { out: T; write: boolean }): Promise<T> =>
    serialized(file, async () => {
      const data = await readData(file);
      const { out, write } = fn(data);
      if (write) await writeData(file, data);
      return out;
    });

  return {
    kind: "local",

    create: (inquiry) =>
      mutate<CreateResult>((data) => {
        const existing = data.inquiries.find((i) => i.idempotencyKey === inquiry.idempotencyKey);
        if (existing) return { out: { created: false, inquiry: existing }, write: false };
        // номерът се издава под същата ключалка като записа: два записа не получават един номер
        const saved: Inquiry = { ...inquiry, number: issueInquiryNumber(data.numbers, inquiry.createdAt), rev: ++data.lastRev };
        data.inquiries.push(saved);
        return { out: { created: true, inquiry: saved }, write: true };
      }),

    async getById(id) {
      return (await readData(file)).inquiries.find((i) => i.id === id) ?? null;
    },

    async list(query = {}) {
      const after = decodeCursor(query.cursor);
      const limit = clampLimit(query.limit);
      const rows = (await readData(file)).inquiries.filter((i) => i.rev > after).sort((a, b) => a.rev - b.rev);
      const items = rows.slice(0, limit);
      return { items, cursor: encodeCursor(items.length ? items[items.length - 1].rev : after), hasMore: rows.length > items.length };
    },

    async adminList(query) {
      // симулирана грешка за проверката на таблото (scripts/check-admin.ts): файл `fail-admin-list` до хранилището
      if (existsSync(path.join(path.dirname(file), "fail-admin-list"))) throw new Error("inquiries-local: симулирана грешка");
      const rows = filterAdminInquiries((await readData(file)).inquiries, query);
      const offset = Math.max(0, Math.floor(query.offset ?? 0));
      const limit = Math.min(200, Math.max(1, Math.floor(query.limit ?? 25)));
      return { rows: rows.slice(offset, offset + limit), total: rows.length };
    },

    assign: (id, assigneeId, update) =>
      mutate<AssignResult>((data) => {
        const index = data.inquiries.findIndex((i) => i.id === id);
        if (index < 0) return { out: { ok: false, reason: "not_found" }, write: false };
        const current = data.inquiries[index];
        const result = applyAssign(current, assigneeId, update, clock().toISOString());
        if ("taken" in result) return { out: { ok: false, reason: "taken", assigneeId: result.taken, inquiry: current }, write: false };
        if (!result.next) return { out: { ok: true, changed: false, inquiry: current }, write: false };
        // без нов `rev`: отговорникът е вътрешен за панела
        data.inquiries[index] = result.next;
        return { out: { ok: true, changed: true, inquiry: result.next }, write: true };
      }),

    addNote: (id, input) =>
      mutate<NoteResult>((data) => {
        const index = data.inquiries.findIndex((i) => i.id === id);
        if (index < 0) return { out: { ok: false, reason: "not_found" }, write: false };
        const current = data.inquiries[index];
        const note: InquiryNote = { id: randomUUID(), at: clock().toISOString(), authorId: input.authorId, text: input.text };
        // без нов `rev`: бележките са вътрешни за панела
        const saved: Inquiry = { ...current, notes: [...(current.notes ?? []), note] };
        data.inquiries[index] = saved;
        return { out: { ok: true, inquiry: saved, note }, write: true };
      }),

    updateStatus: (id, to, update) =>
      mutate<StatusResult>((data) => {
        const index = data.inquiries.findIndex((i) => i.id === id);
        if (index < 0) return { out: { ok: false, reason: "not_found" }, write: false };
        const current = data.inquiries[index];
        const result = applyStatus(current, to, update, clock().toISOString());
        if ("illegal" in result) return { out: { ok: false, reason: "illegal", from: current.status, to }, write: false };
        if (!result.next) return { out: { ok: true, changed: false, inquiry: current }, write: false };
        const saved: Inquiry = { ...result.next, rev: ++data.lastRev };
        data.inquiries[index] = saved;
        return { out: { ok: true, changed: true, inquiry: saved }, write: true };
      }),
  };
}
