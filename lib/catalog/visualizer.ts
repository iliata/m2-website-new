/**
 * Кои подове са готови за визуализатора и примерните стаи (Фаза 4). Само за сървъра.
 * Подовете: data/visualizer/floors.json (`npm run visualizer:floors`), стаите: public/visualizer/rooms/<стая>/room.json.
 */
import "server-only";
import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import type { FloorPlanks, SampleRoom } from "@/lib/visualizer/types";
import { catalog } from "./index";
import type { Series, Variant } from "./types";

export interface VisualizerFloor {
  series: Series;
  variant: Variant;
  planks: FloorPlanks;
}

const ROOT = process.cwd();
const FLOORS = path.join(ROOT, "data/visualizer/floors.json");
let floorsCache: { mtime: number; data: Promise<Record<string, FloorPlanks>> } | null = null;

/** В разработка се чете наново, щом файлът се смени (npm run visualizer:floors); в продукция — веднъж. */
async function floorsFile() {
  const mtime = process.env.NODE_ENV === "production" && floorsCache ? floorsCache.mtime : await stat(FLOORS).then((s) => s.mtimeMs, () => 0);
  if (!floorsCache || floorsCache.mtime !== mtime)
    floorsCache = {
      mtime,
      data: readFile(FLOORS, "utf8")
        .then((t) => JSON.parse(t) as Record<string, FloorPlanks>)
        .catch(() => ({})),
    };
  return floorsCache.data;
}

/** Готовите подове в реда на каталога */
export async function visualizerFloors(): Promise<VisualizerFloor[]> {
  const planks = await floorsFile();
  const out: VisualizerFloor[] = [];
  for (const s of await catalog.listSeries({ sectionId: "floors" }))
    for (const v of s.variants) if (planks[v.id] && !v.tryStopped) out.push({ series: s, variant: v, planks: planks[v.id] });
  return out;
}

/** Има ли вариантът под във визуализатора (бутонът „Виж в моята стая“) */
export async function isVisualizerReady(variantId: string): Promise<boolean> {
  if (!(await floorsFile())[variantId]) return false;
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
