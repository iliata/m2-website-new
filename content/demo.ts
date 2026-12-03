/**
 * ДЕМО данни за началната страница — временни и ясно означени (CLAUDE.md, правило 3).
 * Снимките са 3D визуализации от макета, не са истински продукти. Сменят се с каталога (Фаза 2–3)
 * и с визуализатора (Фаза 4). Цени няма, защото не са истински.
 */
import { placeholderImages } from "./placeholder-images";

const { planks, swatches, roomFloors } = placeholderImages;

/** „Ново в шоурума“ — подреждането на дъските е като в макета */
export const demoNewProducts = [
  { id: "demo-1", name: "Светъл дъб", meta: "Ламинат · демо", image: planks[1] },
  { id: "demo-2", name: "Тъмен дъб", meta: "Винил · демо", image: planks[6] },
  { id: "demo-3", name: "Пясъчен дъб", meta: "Винил · демо", image: planks[8] },
  { id: "demo-4", name: "Меден дъб", meta: "Паркет · демо", image: planks[2] },
] as const;

/** Визуализаторът на началната страница: една стая с пет пода (кръгчетата са от дъските в макета) */
export const demoFloors = [
  { id: "natural", name: "натурален дъб", swatch: swatches[0], room: roomFloors[0] },
  { id: "light", name: "избелен дъб", swatch: swatches[1], room: roomFloors[1] },
  { id: "honey", name: "меден дъб", swatch: swatches[2], room: roomFloors[2] },
  { id: "grey", name: "сив дъб", swatch: swatches[4], room: roomFloors[3] },
  { id: "dark", name: "тъмен дъб", swatch: swatches[3], room: roomFloors[4] },
] as const;
