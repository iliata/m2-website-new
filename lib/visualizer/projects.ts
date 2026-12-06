import type { StudioLayer } from "./studio-types";

export interface StudioProject {
  id: string;
  source: Blob;
  template?: string;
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

export const readProject = (id: string) => change<StudioProject | undefined>("readonly", (objects) => objects.get(id));
export const writeProject = (project: StudioProject) => change("readwrite", (objects) => objects.put(project));
export const deleteProject = (id: string) => change("readwrite", (objects) => objects.delete(id));
