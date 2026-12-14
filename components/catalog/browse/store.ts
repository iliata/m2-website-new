"use client";
/**
 * Адресът като единствен източник на избора и зареждането на статичния индекс (DECISIONS.md № 131).
 * Смяната на филтър пише в адреса с history.pushState: Next.js не прави заявка към сървъра за това, а „Назад“
 * връща предишния избор. Файловете на индекса се теглят веднъж и остават в паметта до края на посещението.
 */
import { useSyncExternalStore } from "react";
import { indexUrl } from "@/lib/catalog/facets/files";
import type { IndexFile, IndexRow } from "@/lib/catalog/facets/types";

const EVENT = "m2:url";
const subscribe = (callback: () => void) => {
  window.addEventListener("popstate", callback);
  window.addEventListener(EVENT, callback);
  return () => {
    window.removeEventListener("popstate", callback);
    window.removeEventListener(EVENT, callback);
  };
};
const snapshot = () => window.location.search;

/** Параметрите в адреса; при рисуването на готовата страница са празни */
export function useSearch(): string {
  return useSyncExternalStore(subscribe, snapshot, () => "");
}

/** Сменя адреса без зареждане на страница. push = нов запис в историята (избор), replace = уточняване (писане) */
export function setUrl(href: string, mode: "push" | "replace" = "push") {
  if (href === window.location.pathname + window.location.search) return;
  if (mode === "push") window.history.pushState(null, "", href);
  else window.history.replaceState(null, "", href);
  window.dispatchEvent(new Event(EVENT));
}

const files = new Map<string, Promise<unknown>>();
/** Един файл на индекса: тегли се веднъж; при грешка следващият опит започва отначало */
export function loadFile<T = IndexFile>(name: string): Promise<T> {
  let pending = files.get(name);
  if (!pending) {
    pending = fetch(indexUrl(name), { credentials: "same-origin" }).then((response) => {
      if (!response.ok) throw new Error(`индекс ${name}: ${response.status}`);
      return response.json();
    });
    pending.catch(() => files.delete(name));
    files.set(name, pending);
  }
  return pending as Promise<T>;
}

const merged = new Map<string, IndexRow[]>();
/** Всички редове от няколко файла, в реда на каталога */
export async function loadRows(names: string[]): Promise<IndexRow[]> {
  const key = names.join("|");
  const ready = merged.get(key);
  if (ready) return ready;
  const parts = await Promise.all(names.map((name) => loadFile(name)));
  const rows = parts.flatMap((part) => part.rows).sort((a, b) => a.o - b.o);
  merged.set(key, rows);
  return rows;
}
/** Редовете, ако вече са в паметта (връщане с „Назад“ рисува списъка веднага) */
export const cachedRows = (names: string[]) => merged.get(names.join("|"));

const SCROLL = "m2:list-scroll";
/** Запомня докъде е стигнал посетителят в списъка, преди да отвори продукт */
export function rememberScroll() {
  try {
    sessionStorage.setItem(SCROLL, JSON.stringify({ url: window.location.pathname + window.location.search, y: window.scrollY }));
  } catch { /* без памет на раздела: браузърът сам връща мястото при „Назад“ */ }
}
/** Мястото в списъка за този адрес, ако посетителят се връща към него */
export function recalledScroll(): number | undefined {
  try {
    const saved = JSON.parse(sessionStorage.getItem(SCROLL) ?? "null") as { url: string; y: number } | null;
    return saved && saved.url === window.location.pathname + window.location.search ? saved.y : undefined;
  } catch {
    return undefined;
  }
}

let popped = false;
if (typeof window !== "undefined") window.addEventListener("popstate", () => { popped = true; });
/** Посетителят е дошъл на този адрес с „Назад“/„Напред“ (в сайта или след пълно зареждане) */
export function wasBack(): boolean {
  if (popped) {
    popped = false;
    return true;
  }
  const entry = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  return entry?.type === "back_forward";
}
