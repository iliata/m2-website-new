/**
 * Кои продукти пасват на коя стая (Фаза 5, DECISIONS „Фаза 5: решения при изпълнението“).
 *
 * Две нива:
 *  - **отбелязани** — `characteristics.rooms` (по вида и влагата от данните, решение Фаза 2) — с предимство, първи;
 *  - **по вида** — `series.roomsByType`: подходящ вид продукт за стаята (по материала и категорията).
 *    Не казва нищо за влагоустойчивост и т.н. — само „подходящ вид настилка за кухня“.
 * Чисти функции: категориите идват отвън.
 */
import type { Material, RoomKey, Series } from "./types";

const LIVING: RoomKey[] = ["hol", "spalnya", "kabinet", "koridor"];
const INDOOR: RoomKey[] = ["hol", "spalnya", "kabinet", "koridor", "kuhnya", "banya"];

/** Категориите (slug), по които се решава извън материала */
export const ROOM_CATEGORIES = {
  interiorDoors: "interiorni-vrati",
  tiles: "plochki-granitogres-i-fayans",
  carpetTiles: "moket-na-plochi",
} as const;

/**
 * Стаите по вида на продукта. `chain` — категорията на серията и родителите ѝ (slug).
 * Празен масив = видът е известен, но не е за стая от къщата (спортни, търговски PVC, первази…);
 * undefined = не знаем вида.
 */
export function roomsByType(s: Pick<Series, "sectionId" | "characteristics">, chain: string[]): RoomKey[] | undefined {
  const c = s.characteristics;
  const material = c.material?.value as Material | undefined;
  const commercial = c.durability?.confident && c.durability.value === "commercial";
  switch (s.sectionId) {
    case "doors":
      // само самите врати; касите и дръжките са към тях
      return chain.includes(ROOM_CATEGORIES.interiorDoors) ? INDOOR : [];
    case "bath":
      if (chain.includes(ROOM_CATEGORIES.tiles)) return ["banya", "kuhnya"];
      // санитарията е в свои категории от първо ниво (решение 64): всичко друго в банята е за банята
      return ["banya"];
    case "outdoor":
      return ["terasa"];
    case "pro":
      return [];
  }
  if (!material) return undefined;
  switch (material) {
    case "laminate":
    case "parquet":
    case "hybrid":
      return LIVING;
    case "vinyl":
      return commercial ? ["kabinet"] : INDOOR;
    case "carpet":
      return commercial || chain.includes(ROOM_CATEGORIES.carpetTiles) ? ["kabinet"] : ["spalnya", "kabinet"];
    case "pvc":
    case "linoleum":
      return commercial ? [] : ["kuhnya", "koridor"];
    case "decking":
    case "turf":
      return ["terasa"];
    case "wall-panel":
    case "wall-3d":
      return LIVING;
    case "wall-pvc":
      return ["kuhnya", "banya"];
    default:
      return [];
  }
}

export type RoomTier = "marked" | "type";

/** Отбелязана стая, подходящ вид или нищо */
export function roomTier(s: Pick<Series, "characteristics" | "roomsByType">, room: RoomKey): RoomTier | null {
  const marked = s.characteristics.rooms;
  if (marked?.confident && marked.value.includes(room)) return "marked";
  if (s.roomsByType?.includes(room)) return "type";
  return null;
}

/** За филтъра „Помещение“: да / не / не знаем (нито отбелязани стаи, нито известен вид) */
export function roomFit(s: Pick<Series, "characteristics" | "roomsByType">, room: RoomKey): "yes" | "no" | "unknown" {
  if (roomTier(s, room)) return "yes";
  return s.characteristics.rooms?.confident || s.roomsByType ? "no" : "unknown";
}

/** Всички стаи на серията (отбелязаните първо) — за броя до филтъра */
export function roomsOf(s: Pick<Series, "characteristics" | "roomsByType">): RoomKey[] {
  const marked = s.characteristics.rooms?.confident ? s.characteristics.rooms.value : [];
  return [...new Set([...marked, ...(s.roomsByType ?? [])])];
}
