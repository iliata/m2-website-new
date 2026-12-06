import type { StudioLayer } from "./studio-types";
import { materialPixels } from "./studio-render";
import { paintProject } from "./studio-paint";

export async function renderProject(original: ImageData, layers: StudioLayer[], floorMask?: ImageData) {
  const entries = await Promise.all(layers.map(async (layer) => ({ ...layer, texture: await materialPixels(layer.material) })));
  if (!entries.length) return undefined;
  try {
    return await new Promise<ImageData>((resolve, reject) => {
      const worker = new Worker(new URL("./studio.worker.ts", import.meta.url), { type: "module" });
      const timeout = setTimeout(() => {
        worker.terminate();
        reject(new Error("Studio worker timed out"));
      }, 5000);
      worker.onmessage = ({ data }: MessageEvent<ImageData | null>) => {
        clearTimeout(timeout);
        worker.terminate();
        if (data) resolve(data);
        else reject(new Error("Studio rendering failed"));
      };
      worker.onerror = () => {
        clearTimeout(timeout);
        worker.terminate();
        reject(new Error("Studio worker unavailable"));
      };
      worker.postMessage({ original, layers: entries, floorMask });
    });
  } catch {
    return paintProject(original, entries, floorMask);
  }
}
