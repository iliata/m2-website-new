import type { FloorPlanks } from "@/lib/visualizer/types";

/** Подът, както го вижда браузърът (само нужното за избора и рисуването) */
export interface VizFloor {
  /** вариантът */
  id: string;
  name: string;
  colorName?: string;
  /** вид: laminate, parquet, vinyl, hybrid */
  kind: string;
  tone?: string;
  brand?: string;
  /** „17,50 €/м²“; празно = „Цена при запитване“ */
  price?: string;
  href: string;
  image?: string;
  planks: FloorPlanks;
}
