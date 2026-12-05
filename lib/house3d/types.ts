/**
 * Типовете на 3D къщата (Фаза 5). Описание: docs/HOUSE3D.md.
 */
import type { FloorPlanks } from "@/lib/visualizer/types";

/** Под за смяна в къщата — същите данни като във визуализатора (атлас + истински размер) */
export interface HouseFloor {
  /** вариантът */
  id: string;
  name: string;
  colorName?: string;
  /** „17,50 €/м²“; празно = няма цена в данните */
  price?: string;
  href: string;
  image?: string;
  planks: FloorPlanks;
}

/** Какво казва public/house/house.json за една стая (three.js: x надясно, y нагоре, z към зрителя) */
export interface HouseRoomBox {
  min: [number, number, number];
  max: [number, number, number];
  /** името на пода в модела */
  floor: string;
}
