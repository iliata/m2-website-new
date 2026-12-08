import "server-only";
/**
 * Публикуваното съдържание, както го чете публичният сайт. Само за сървъра. Панелът пише файла при „Публикувай“
 * (по подразбиране `.admin-local/content-published.json`, извън git); черновите не са в него. Няма файл → сайтът е
 * точно както идва от `content/*.ts` и `data/*.json`. С истинската база това става образът от ADMIN_PLAN §3.4.
 *
 * Прегледът на чернова в панела слага черновата върху публикуваното само за една заявка (`React.cache`): нищо не
 * се записва, затова чернова не може да излезе на сайта.
 */
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { cache } from "react";
import { emptyContent, type PublishedContent } from "./types";

export const contentDataFile = () => process.env.CONTENT_DATA_FILE || path.join(process.cwd(), ".admin-local", "content-published.json");

interface FileState {
  mtime: number;
  data: PublishedContent;
  checkedAt: number;
}

export function createContentReader(file: () => string = contentDataFile) {
  let state: FileState | null = null;
  async function read(): Promise<PublishedContent> {
    // в продукционна версия файлът се проверява най-много веднъж на 2 s; при разработка всеки път
    const now = Date.now();
    if (state && process.env.NODE_ENV === "production" && now - state.checkedAt < 2000) return state.data;
    const mtime = await stat(/*turbopackIgnore: true*/ file()).then((s) => s.mtimeMs, () => 0);
    if (state && state.mtime === mtime) {
      state.checkedAt = now;
      return state.data;
    }
    let data = emptyContent();
    if (mtime) {
      try {
        data = { ...emptyContent(), ...(JSON.parse(await readFile(/*turbopackIgnore: true*/ file(), "utf8")) as PublishedContent) };
      } catch {
        // счупен или наполовина записан файл: остават последните добри данни
        if (state) return state.data;
      }
    }
    state = { mtime, data, checkedAt: now };
    return data;
  }
  /** следващото четене гледа файла веднага (след „Публикувай“), без да чака 2-те секунди */
  read.reset = () => {
    if (state) state.checkedAt = 0;
  };
  return read;
}

const readPublished = createContentReader();

/**
 * Вика се от панела веднага след „Публикувай“, преди страниците да се построят наново: иначе в продукционна
 * версия новата страница може да се построи от данни на до 2 секунди и да остане така.
 */
export function resetContentCache() {
  readPublished.reset();
}

/** Черновите за прегледа в панела: само за текущата заявка */
const previewSlot = cache((): { docs: Record<string, unknown> | null } => ({ docs: null }));

/** Само за прегледа в панела: черновите отгоре на публикуваното, за тази заявка */
export function setPreviewDocs(docs: Record<string, unknown>) {
  previewSlot().docs = docs;
}

/** ключовете, показани в прегледа на тази заявка (насрочена статия се вижда в прегледа) */
export function previewKeys(): string[] {
  return Object.keys(previewSlot().docs ?? {});
}

export async function contentDocs(): Promise<Record<string, unknown>> {
  const published = (await readPublished()).docs;
  const preview = previewSlot().docs;
  return preview ? { ...published, ...preview } : published;
}
