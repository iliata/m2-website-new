"use client";
/**
 * „Моят проект“ (преди „Моята стая“; Фаза 4, решение 8 и етап Б1 на плана за доверието): продуктите по стаи и
 * картинките от визуализатора. Само в браузъра на посетителя (localStorage), без регистрация. Картинките не излизат
 * от устройството, освен ако посетителят изрично ги прикачи към запитване (решение 10).
 *
 * Правилата за списъка (добавяне, местене, групиране, връзка за споделяне) са в lib/project/state.ts; тук е само
 * пазенето. Всяко четене и писане е в try/catch: в браузър без място или със забранено хранилище сайтът работи,
 * само че проектът не се пази.
 */
import { useSyncExternalStore } from "react";
import type { RoomId } from "@/content/rooms";
import { normalizeItems, putItem, removeItem, type ProjectItem, type PutResult } from "@/lib/project/state";

/** Продукт в проекта (цена не се пази: вижда се само на страницата на продукта) */
export type SavedProduct = ProjectItem;

export interface SavedPicture {
  id: string;
  /** JPEG като data: адрес, до 1200 px широк */
  src: string;
  floor: string;
  floorHref?: string;
  materials?: { name: string; code?: string; href?: string; image?: string; price?: string; surface?: string }[];
  editable?: boolean;
  room: string;
  /** id на примерната стая; липсва при собствена снимка */
  roomId?: string;
  savedAt: number;
}

export interface MyRoom {
  products: SavedProduct[];
  pictures: SavedPicture[];
}

const KEY = "m2-moyata-staya";
const EVENT = "m2-moyata-staya";
/** localStorage има около 5 МБ; една картинка е около 150 КБ */
export const MAX_PICTURES = 12;
const EMPTY: MyRoom = { products: [], pictures: [] };

let cache: { raw: string | null; value: MyRoom } = { raw: null, value: EMPTY };

function read(): MyRoom {
  if (typeof window === "undefined") return EMPTY;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return EMPTY;
  }
  if (raw === cache.raw) return cache.value;
  let value = EMPTY;
  try {
    const j = raw ? JSON.parse(raw) : null;
    // старите записи (без стая, без код, с цена) се четат: цената се маха, продуктът отива в „Още без стая“
    if (j && Array.isArray(j.products) && Array.isArray(j.pictures)) value = { products: normalizeItems(j.products), pictures: j.pictures };
  } catch {
    // повредени данни → празна стая
  }
  cache = { raw, value };
  return value;
}

function write(next: MyRoom): boolean {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    return false; // няма място
  }
  window.dispatchEvent(new Event(EVENT));
  return true;
}

function subscribe(cb: () => void) {
  const onStorage = (e: StorageEvent) => e.key === KEY && cb();
  window.addEventListener("storage", onStorage);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(EVENT, cb);
  };
}

export function useMyRoom(): MyRoom {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

export const myRoom = {
  has: (variantId: string) => read().products.some((p) => p.variantId === variantId),
  /**
   * Слага продукта в стая или го мести в друга. Връща какво е станало: „added“, „moved“, „same“, „full“ (проектът
   * е пълен) или „failed“ (браузърът не може да пази).
   */
  put(p: SavedProduct, room: RoomId | undefined): PutResult["change"] | "failed" {
    const cur = read();
    const next = putItem(cur.products, p, room);
    if (next.change === "same" || next.change === "full") return next.change;
    return write({ ...cur, products: next.items }) ? next.change : "failed";
  },
  removeProduct(variantId: string) {
    const cur = read();
    write({ ...cur, products: removeItem(cur.products, variantId) });
  },
  /** Идентификатор на снимката или false, когато браузърът не може да я запази. */
  addPicture(p: Omit<SavedPicture, "id" | "savedAt">): string | false {
    const cur = read();
    if (cur.pictures.length >= MAX_PICTURES) return false;
    const pic: SavedPicture = { ...p, id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, savedAt: Date.now() };
    return write({ ...cur, pictures: [pic, ...cur.pictures] }) && pic.id;
  },
  putProjectPreview(id: string, preview: Omit<SavedPicture, "id" | "savedAt">): boolean {
    const current = read();
    const other = current.pictures.filter((picture) => picture.id !== id);
    if (other.length >= MAX_PICTURES) return false;
    return write({ ...current, pictures: [{ ...preview, id, savedAt: Date.now() }, ...other] });
  },
  removePicture(id: string) {
    const cur = read();
    write({ ...cur, pictures: cur.pictures.filter((x) => x.id !== id) });
  },
};
