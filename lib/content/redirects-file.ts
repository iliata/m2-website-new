/**
 * Публикуваните от панела пренасочвания, както ги чете proxy.ts (по подразбиране `.admin-local/redirects-published.json`,
 * извън git). Няма файл → само старият списък. Без `server-only`: proxy.ts не е React компонент.
 */
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import type { PublishedRedirects, RedirectDoc } from "./types";

export const redirectsDataFile = () => process.env.REDIRECTS_DATA_FILE || path.join(process.cwd(), ".admin-local", "redirects-published.json");

export function createRedirectsReader(file: () => string = redirectsDataFile) {
  let state: { mtime: number; items: RedirectDoc[]; checkedAt: number } | null = null;
  return async function read(): Promise<{ items: RedirectDoc[]; changed: boolean }> {
    const now = Date.now();
    if (state && process.env.NODE_ENV === "production" && now - state.checkedAt < 2000) return { items: state.items, changed: false };
    const mtime = await stat(/*turbopackIgnore: true*/ file()).then((s) => s.mtimeMs, () => 0);
    if (state && state.mtime === mtime) {
      state.checkedAt = now;
      return { items: state.items, changed: false };
    }
    let items: RedirectDoc[] = [];
    if (mtime) {
      try {
        items = (JSON.parse(await readFile(/*turbopackIgnore: true*/ file(), "utf8")) as PublishedRedirects).redirects ?? [];
      } catch {
        if (state) return { items: state.items, changed: false };
      }
    }
    state = { mtime, items, checkedAt: now };
    return { items, changed: true };
  };
}
