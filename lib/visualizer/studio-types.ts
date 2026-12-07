/**
 * Типовете на визуализатора на цяла стая (под, стени, врата, санитария). Описание: docs/VISUALIZER.md.
 */
import type { FloorLaying, FloorPattern } from "./plank-layout";
import type { Mat3, Pt } from "./homography";
import type { FloorPlanks } from "./types";

export const surfaceLabels = { floor: "Под", wall: "Стени", door: "Врата", fixture: "Санитария" } as const;
export type Surface = keyof typeof surfaceLabels;
export const surfaces = Object.keys(surfaceLabels) as Surface[];
/** Четири ъгъла в реда: горе вляво, горе вдясно, долу вдясно, долу вляво (в px на снимката) */
export type Corners = [Pt, Pt, Pt, Pt];

/** Плоска снимка на плочка или пано с истински размер в мм */
export interface TileTexture {
  src: string;
  /** размерът на една плочка или пано от данните */
  widthMm: number;
  heightMm: number;
  /** снимката е мостра от повърхността (не цяла плочка): ширина ÷ височина на мострата */
  sample?: number;
  /** цветът на фугата (sRGB 0..255) и ширината ѝ в мм */
  grout: [number, number, number];
  groutMm: number;
}

/**
 * Как стои санитарията върху своя снимка (lib/visualizer/fixture-place.ts): на пода до стената или на стената.
 * Размерите са приблизителни (обичайни за вида или от името на продукта) и служат само за подреждането.
 */
export interface FixturePlace {
  mount: "floor" | "wall";
  /** едно от двете: ширина или височина в мм; другото идва от снимката */
  widthMm?: number;
  heightMm?: number;
  /** при монтаж на стена: височината на горния ръб над пода, мм */
  topMm?: number;
  /** колко пред стената е средата на предмета, мм */
  outMm: number;
}

/** Изрязана снимка на бял фон (врата отпред, санитария) */
export interface Cutout {
  src: string;
  /** ширина ÷ височина на изрязаното */
  ratio: number;
  /** истински размер, когато го има в данните */
  widthMm?: number;
  heightMm?: number;
  /** за санитарията: къде стои в примерната баня */
  zone?: "basin" | "toilet";
  /** за санитарията: как стои върху своя снимка */
  place?: FixturePlace;
  /** полето около предмета в изрязаната снимка, като част от страната */
  pad: number;
  /** комплект шкаф с умивалник (по данните): показва се целият комплект */
  set?: boolean;
}

export interface StudioMaterial {
  id: string;
  name: string;
  /** малката снимка за списъка */
  image: string;
  href: string;
  code: string;
  price?: string;
  /** размерът за хората: „60 × 120 см“ */
  size?: string;
  planks?: FloorPlanks;
  /** под на дъски: размерите, фаската, подредбите и гланцът от данните на продукта */
  laying?: FloorLaying;
  tile?: TileTexture;
  cutout?: Cutout;
}

export type Materials = Record<Surface, StudioMaterial[]>;

/** Един приложен продукт */
export interface StudioLayer {
  id: string;
  surface: Surface;
  material: StudioMaterial;
  /** под и стени: завъртане на шарката спрямо подразбирането (градуси) и номер на подредбата */
  rotation?: number;
  seed?: number;
  /** под на дъски: избраната подредба, когато продуктът позволява повече от една */
  pattern?: FloorPattern;
  /** врата и санитария: къде е в снимката (px) */
  quad?: Corners;
  /** своя снимка: размерът, избран от посетителя (1 = според преценката) */
  zoom?: number;
  /** своя снимка: сложена е точно върху вратата, която вече е на снимката */
  replace?: boolean;
}

/** Равнина в снимката: връзка „пиксел → мм върху равнината“ */
export interface PlaneGeometry {
  pxToMm: Mat3;
}

export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
