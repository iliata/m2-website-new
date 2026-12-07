/**
 * Разпознаването на под, стени, врата и мебели в снимката на посетителя. Работи в браузъра, в отделна нишка
 * (public/visualizer/seg/seg-worker.mjs): снимката не излиза от устройството и нищо не се тегли от чужд адрес.
 * Моделът и изпълнителят му (около 24 МБ общо) се свалят едва когато посетителят качи своя снимка.
 * Лицензи: docs/ASSETS.md.
 */
import { SEG_GROUPS, SEG_GROUP_OF, SEG_SIDE } from "./detect";
import type { RawSegmentation } from "./image-ops";

export const SEG_BASE = "/visualizer/seg/";
/** размерът на модела + изпълнителя, за показване на напредъка */
export const SEG_BYTES = 9_769_665 + 14_848_852;
const TIMEOUT_MS = 90_000;

export type SegmentStatus = { stage: "download"; percent: number } | { stage: "run" };

/**
 * Има ли смисъл да се опитва: трябват WebAssembly и работна нишка; на устройство с малко памет или с включено
 * пестене на данни моделът не се сваля и подът се намира по цвят.
 */
export function canSegment(): boolean {
  if (typeof window === "undefined" || typeof Worker === "undefined" || typeof WebAssembly === "undefined") return false;
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (nav.deviceMemory !== undefined && nav.deviceMemory < 3) return false;
  if (nav.connection?.saveData) return false;
  return true;
}

let worker: Worker | null = null;
let nextId = 1;

/** Размерът, в който моделът вижда снимката: дългата страна SEG_SIDE (по-малка снимка не се уголемява над нея), двете кратни на 32 */
export function modelSize(width: number, height: number): [number, number] {
  const k = SEG_SIDE / Math.max(width, height);
  const [w, h] = [width * k, height * k];
  const round = (v: number) => Math.max(64, Math.round(v / 32) * 32);
  return [round(w), round(h)];
}

export function segment(photo: HTMLCanvasElement, onStatus?: (status: SegmentStatus) => void): Promise<RawSegmentation & { ms: number }> {
  const [w, h] = modelSize(photo.width, photo.height);
  const small = document.createElement("canvas");
  small.width = w;
  small.height = h;
  const ctx = small.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(photo, 0, 0, w, h);
  const pixels = ctx.getImageData(0, 0, w, h).data;
  return new Promise((resolve, reject) => {
    const id = nextId++;
    let current: Worker;
    try {
      current = worker ??= new Worker(`${SEG_BASE}seg-worker.mjs`, { type: "module" });
    } catch (error) {
      reject(error);
      return;
    }
    const stop = (error?: Error) => {
      clearTimeout(timer);
      current.removeEventListener("message", onMessage);
      current.removeEventListener("error", onError);
      if (error) {
        // след грешка нишката се спира; следващият опит започва начисто
        current.terminate();
        if (worker === current) worker = null;
        reject(error);
      }
    };
    const timer = setTimeout(() => stop(new Error("segmentation timeout")), TIMEOUT_MS);
    const onError = () => stop(new Error("segmentation worker failed"));
    const onMessage = ({ data }: MessageEvent) => {
      if (data.type === "progress") onStatus?.({ stage: "download", percent: Math.min(100, Math.round((100 * data.loaded) / data.total)) });
      else if (data.type === "stage") onStatus?.({ stage: "run" });
      else if (data.id !== id) return;
      else if (data.type === "result") {
        stop();
        resolve({ w: data.w, h: data.h, groups: data.groups, ms: data.ms });
      } else if (data.type === "error") stop(new Error(data.message));
    };
    current.addEventListener("message", onMessage);
    current.addEventListener("error", onError);
    current.postMessage({ type: "run", id, width: w, height: h, pixels, base: new URL(SEG_BASE, window.location.href).href, total: SEG_BYTES, groupOf: SEG_GROUP_OF, groups: SEG_GROUPS }, [pixels.buffer]);
  });
}
