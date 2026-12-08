/**
 * Кои подове са готови за визуализатора и примерните стаи (Фаза 4). Само за сървъра.
 * Подовете: data/visualizer/floors.json (`npm run visualizer:floors`), стаите: public/visualizer/rooms/<стая>/room.json.
 */
import "server-only";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import floorsData from "@/data/visualizer/floors.json";
import { derived } from "@/lib/storage/data-files";
import type { FloorPlanks, SampleRoom } from "@/lib/visualizer/types";
import { catalog } from "./index";
import type { Series, Variant } from "./types";

export interface VisualizerFloor {
  series: Series;
  variant: Variant;
  planks: FloorPlanks;
}

const ROOT = process.cwd();
/**
 * Файлът е част от сборката (малък е): в Cloudflare Workers няма диск. При разработка Next го зарежда наново,
 * щом се смени (npm run visualizer:floors).
 */
const planks = floorsData as unknown as Record<string, FloorPlanks>;

/** Готовите подове в реда на каталога */
export function visualizerFloors(): Promise<VisualizerFloor[]> {
  return derived("visualizer-floors", async () => {
    const out: VisualizerFloor[] = [];
    for (const s of await catalog.listSeries({ sectionId: "floors" }))
      for (const v of s.variants) if (planks[v.id] && !v.tryStopped) out.push({ series: s, variant: v, planks: planks[v.id] });
    return out;
  });
}

/** Подът е над прага на визуализатора и не е спрян: за вариант, който вече е зареден */
export const isFloorReady = (variant: Variant) => !!planks[variant.id] && !variant.tryStopped;

/** Има ли вариантът под във визуализатора (бутонът „Виж в моята стая“) */
export async function isVisualizerReady(variantId: string): Promise<boolean> {
  if (!planks[variantId]) return false;
  // спрян от панела или от ограничение на марката (lib/catalog/site-fields.ts): действа на следващата заявка
  return !(await catalog.getVariant(variantId))?.variant.tryStopped;
}

const ROOM_NAMES: Record<string, string> = { hol: "Хол", spalnya: "Спалня", kuhnya: "Кухня" };

export async function sampleRooms(): Promise<SampleRoom[]> {
  const dir = path.join(ROOT, "public/visualizer/rooms");
  const ids = await readdir(dir).catch(() => [] as string[]);
  const rooms: SampleRoom[] = [];
  for (const id of ids) {
    try {
      const j = JSON.parse(await readFile(path.join(dir, id, "room.json"), "utf8"));
      rooms.push({
        id,
        name: ROOM_NAMES[id] ?? id,
        size: j.size,
        beauty: `/visualizer/rooms/${id}/beauty.jpg`,
        floorMask: `/visualizer/rooms/${id}/floor-mask.png`,
        floorLight: `/visualizer/rooms/${id}/beauty.jpg`,
        lightAlbedo: j.lightAlbedo,
        floorPoints: j.floorPoints,
        plankAngle: j.plankAngle,
      });
    } catch {
      // стая без room.json още не е готова
    }
  }
  return rooms.sort((a, b) => Object.keys(ROOM_NAMES).indexOf(a.id) - Object.keys(ROOM_NAMES).indexOf(b.id));
}
