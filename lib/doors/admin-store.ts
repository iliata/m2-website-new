/**
 * Данните на конфигуратора, качени през панела (фаза D3). Само местен режим, както целият панел сега: файлове в
 * `.admin-local/door-data/` (извън git). Качването става чернова; на сайта излиза едва след „Публикувай“.
 * На живо панелът е затворен и сайтът чете вградения набор; хранилището в базата е за етап П2 на панела
 * (docs/DOOR-CONFIGURATOR.md § 9).
 */
import "server-only";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { validateDataset } from "./dataset";
import type { DoorDataset } from "./types";

export interface DoorUploadMeta {
  at: string;
  /** id на служителя */
  by: string;
  /** имената на качените файлове */
  files: string[];
}
export interface StoredDoorData {
  meta: DoorUploadMeta;
  dataset: DoorDataset;
}
/** Резултатът от последното качване, за да го покаже страницата след пренасочването */
export interface DoorUploadResult {
  at: string;
  ok: boolean;
  files: string[];
  errors: string[];
}

const dir = () => process.env.DOOR_DATA_DIR || path.join(process.cwd(), ".admin-local", "door-data");
const file = (name: "draft" | "published" | "last") => path.join(dir(), `${name}.json`);

async function readJson<T>(name: "draft" | "published" | "last"): Promise<T | null> {
  try {
    return JSON.parse(await readFile(file(name), "utf8")) as T;
  } catch {
    return null;
  }
}

async function writeJson(name: "draft" | "published" | "last", value: unknown) {
  await mkdir(dir(), { recursive: true });
  const tmp = `${file(name)}.tmp`;
  await writeFile(tmp, JSON.stringify(value));
  await rename(tmp, file(name));
}

/** Запис на диска се чете наново през проверката: повреден или стар файл не стига до сайта */
async function readStored(name: "draft" | "published"): Promise<StoredDoorData | null> {
  const stored = await readJson<StoredDoorData>(name);
  if (!stored?.meta || !stored.dataset) return null;
  const checked = validateDataset(stored.dataset);
  return checked.ok ? { meta: stored.meta, dataset: checked.dataset } : null;
}

export const readDoorDraft = () => readStored("draft");
export const readPublishedDoorData = () => readStored("published");
export const readLastDoorUpload = () => readJson<DoorUploadResult>("last");
export const saveLastDoorUpload = (result: DoorUploadResult) => writeJson("last", result);
export const saveDoorDraft = (stored: StoredDoorData) => writeJson("draft", stored);
export const dropDoorDraft = () => rm(file("draft"), { force: true });
export const dropPublishedDoorData = () => rm(file("published"), { force: true });

/** Черновата става публикуваният набор. Връща го, или null, ако чернова няма. */
export async function publishDoorDraft(): Promise<StoredDoorData | null> {
  const draft = await readDoorDraft();
  if (!draft) return null;
  await writeJson("published", draft);
  await dropDoorDraft();
  return draft;
}
