/**
 * Типовете на визуализатора (Фаза 4). Описание: docs/VISUALIZER.md.
 */

/** Под от изрязани дъски (решение 4): атлас + размерите. Шейдърът ги редува на случаен принцип. */
export interface FloorPlanks {
  /** адрес на атласа (WebP) */
  atlas: string;
  atlasSize: [number, number];
  /** реалната дъска: ширина (между фугите) и дължина в мм */
  widthMm: number;
  lengthMm: number;
  /** мм на един пиксел от атласа (еднакво за всички парчета) */
  mmPerPx: number;
  pattern: "straight";
  /** парчетата в атласа: правоъгълник в px (дължината по x) и дължината в мм */
  pieces: { x: number; y: number; w: number; h: number; lengthMm: number }[];
  /** среден цвят (sRGB) — за стените и за бързия изглед, докато се зарежда атласът */
  meanRgb: [number, number, number];
}

/** Точка от пода в мм ↔ пиксел от снимката */
export interface FloorPoint {
  mm: [number, number];
  px: [number, number];
}

/** Примерна стая (от Blender) */
export interface SampleRoom {
  id: string;
  name: string;
  /** размер на снимките в px */
  size: [number, number];
  /** стаята с неутрален светъл под */
  beauty: string;
  /** покритие на пода (сиво, 255 = под, видим) */
  floorMask: string;
  /** светлина и сенки по пода при бял под (sRGB, 8 бита); шейдърът умножава цвета на дъските по нея */
  floorLight: string;
  /** яркостта, която има бял под в `floorLight` (албедо на белия материал в рендера) */
  lightAlbedo: number;
  /** ≥ 4 точки на пода: мм ↔ px (хомография) */
  floorPoints: FloorPoint[];
  /** посоката на дъските по подразбиране: 0 = по оста x на пода, 90 = по y */
  plankAngle: 0 | 90;
}
