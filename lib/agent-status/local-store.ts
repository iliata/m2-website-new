/**
 * Хранилището за разработка: един JSON файл (по подразбиране `.admin-local/agent-status.json`; папката не влиза в
 * git). Същият подход като при запитванията (lib/inquiries/local-store.ts): всяка промяна минава под ключалка
 * (в процеса и между процесите), чете файла наново и записва атомарно (временен файл + преименуване).
 *
 * Само за разработка и тестове. За истинския сайт няма изпълнение, докато не се реши къде е базата
 * (runtime.ts го пази затворено).
 */
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { appendSnapshot, type AgentStatusStore } from "./store";
import type { AgentStatusSnapshot } from "./types";

interface LocalAgentStatusData {
  format: 1;
  /** по време нагоре; последната е най-новата */
  history: AgentStatusSnapshot[];
}

const empty = (): LocalAgentStatusData => ({ format: 1, history: [] });

export const defaultAgentStatusFile = () => process.env.AGENT_STATUS_LOCAL_STORE || path.join(process.cwd(), ".admin-local", "agent-status.json");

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
      if (i > 400) throw new Error("agent-status-local: хранилището е заключено");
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

async function readData(file: string): Promise<LocalAgentStatusData> {
  try {
    return { ...empty(), ...(JSON.parse(await readFile(file, "utf8")) as LocalAgentStatusData) };
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return empty();
    throw err;
  }
}

async function writeData(file: string, data: LocalAgentStatusData): Promise<void> {
  await mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${randomUUID()}.tmp`;
  await writeFile(tmp, JSON.stringify(data), "utf8");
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

export function createLocalAgentStatusStore(file: string = defaultAgentStatusFile()): AgentStatusStore {
  return {
    kind: "local",

    record: (snapshot) =>
      serialized(file, async () => {
        const data = await readData(file);
        data.history = appendSnapshot(data.history, snapshot);
        await writeData(file, data);
      }),

    async latest() {
      return (await readData(file)).history.at(-1) ?? null;
    },

    async history(limit = 50) {
      const all = (await readData(file)).history;
      return all.slice(-Math.max(1, Math.min(500, Math.floor(limit) || 50))).reverse();
    },
  };
}
