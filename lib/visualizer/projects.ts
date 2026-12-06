/**
 * Запазените стаи от визуализатора: в IndexedDB на браузъра, нищо не излиза от устройството.
 * При своя снимка се пазят и разпознатите повърхности (една PNG: под в червеното, стени в зеленото,
 * мебели в синьото) и настройките, за да се отвори стаята точно както е била.
 */
import type { Camera } from "./room-geometry";
import type { Corners, StudioLayer } from "./studio-types";

export interface SavedQuad { quad: Corners; a: number; b: number }

export interface StudioProject {
  id: string;
  version: 2;
  /** примерна стая */
  room?: string;
  /** своя снимка (JPEG, вече смалена) */
  source?: Blob;
  own?: {
    auto: "model" | "color";
    camera: Camera;
    scale: number;
    floorQuad?: SavedQuad;
    wallQuad?: SavedQuad;
    masks: Blob;
    /** още три маски в една картинка: вратата от снимката, прозорци и завеси, покрити предмети по стената */
    masks2?: Blob;
  };
  layers: StudioLayer[];
}

const store = "rooms";

function openProjects() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("m2-studio", 1);
    request.onupgradeneeded = () => request.result.createObjectStore(store, { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function change<T>(mode: IDBTransactionMode, operation: (objects: IDBObjectStore) => IDBRequest<T>) {
  const db = await openProjects();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(store, mode);
      const request = operation(transaction.objectStore(store));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = transaction.onerror = () => reject(transaction.error ?? request.error);
    });
  } finally {
    db.close();
  }
}

/** Стая, запазена с по-стара версия на визуализатора, не се отваря (връща undefined) */
export const readProject = async (id: string) => {
  const project = await change<StudioProject | undefined>("readonly", (objects) => objects.get(id));
  return project?.version === 2 ? project : undefined;
};
export const writeProject = (project: StudioProject) => change("readwrite", (objects) => objects.put(project));
export const deleteProject = (id: string) => change("readwrite", (objects) => objects.delete(id));

/** Трите маски в една картинка (червено, зелено, синьо) и обратно */
export function packMasks(width: number, height: number, floor: ArrayLike<number>, wall: ArrayLike<number>, front: ArrayLike<number>): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(width * height * 4);
  for (let i = 0, j = 0; i < width * height; i++, j += 4) {
    out[j] = floor[i];
    out[j + 1] = wall[i];
    out[j + 2] = front[i];
    out[j + 3] = 255;
  }
  return out;
}

export function unpackMasks(rgba: ArrayLike<number>, n: number) {
  const floor = new Uint8ClampedArray(n), wall = new Uint8ClampedArray(n), front = new Uint8ClampedArray(n);
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    floor[i] = rgba[j];
    wall[i] = rgba[j + 1];
    front[i] = rgba[j + 2];
  }
  return { floor, wall, front };
}
