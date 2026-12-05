import type { Pt } from "./homography";
import type { FloorPlanks } from "./types";

export const surfaceLabels = { floor: "Под", wall: "Стени", door: "Врата", fixture: "Санитария" } as const;
export type Surface = keyof typeof surfaceLabels;
export type Corners = [Pt, Pt, Pt, Pt];

export interface StudioMaterial {
  id: string;
  name: string;
  image: string;
  href: string;
  code: string;
  kind: Surface;
  price?: string;
  planks?: FloorPlanks;
}

export interface StudioLayer {
  id: string;
  points: Corners;
  material: StudioMaterial;
}
