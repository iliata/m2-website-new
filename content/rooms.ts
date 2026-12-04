/**
 * Помещенията (къщата на началната страница, по-късно страниците на помещенията — Фаза 5).
 * Позициите на точките са от макета (% от снимката dollhouse). Списъците „подходящо“ са само
 * категории, които съществуват в каталога (data/categories.json).
 */
export type RoomId = "spalnya" | "banya" | "kabinet" | "hol" | "kuhnya" | "koridor" | "terasa";

export interface Room {
  id: RoomId;
  label: string;
  /** Позиция на точката върху къщата */
  pin: { x: string; y: string };
  suits: string[];
}

/**
 * „Към продуктите“ от къщата (преглед В3): помощникът с избраната стая; банята и терасата — направо в раздела.
 * Страниците на помещенията идват във Фаза 6.
 */
export function roomProductsHref(id: RoomId): string {
  if (id === "banya") return "/banya";
  if (id === "terasa") return "/navan";
  return `/pomoshtnik?pomeshtenie=${id}`;
}

export const rooms: Room[] = [
  { id: "spalnya", label: "Спалня", pin: { x: "18.4%", y: "28%" }, suits: ["Паркет", "Мокет", "Интериорни врати"] },
  { id: "banya", label: "Баня", pin: { x: "41.9%", y: "30.9%" }, suits: ["Плочки и фаянс", "Санитария", "Мебели за баня"] },
  { id: "kabinet", label: "Кабинет", pin: { x: "62.8%", y: "33.5%" }, suits: ["Ламинат", "Мокет на плочи", "Стенни панели"] },
  { id: "hol", label: "Хол", pin: { x: "20.3%", y: "56.2%" }, suits: ["Ламинат и паркет", "Стенни панели", "Интериорни врати"] },
  { id: "kuhnya", label: "Кухня", pin: { x: "47.7%", y: "59.6%" }, suits: ["Винил, който понася вода", "Плочки", "Первази"] },
  { id: "koridor", label: "Коридор", pin: { x: "66.8%", y: "62%" }, suits: ["Издръжлив ламинат", "Интериорни врати", "Стенни панели"] },
  { id: "terasa", label: "Тераса", pin: { x: "85.4%", y: "66.1%" }, suits: ["Декинг", "Изкуствена трева"] },
];

export const defaultRoom: RoomId = "hol";
