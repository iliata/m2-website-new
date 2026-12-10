/**
 * Помещенията: „Моят проект“, помощникът, визуализаторът и скритата 3D къща. Страниците /pomeshtenia са махнати
 * (DECISIONS.md № 46, № 54): старите им адреси водят с 301 към продуктите (data/redirects.json, roomProductsHref).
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
 * „Към продуктите“ за стаята. След махането на „По помещение“ (DECISIONS.md № 46) това е същата цел като 301-ът от
 * стария адрес /pomeshtenia/<стая> (data/redirects.json; тест: lib/content/segment-redirects.test.ts):
 * подовете с филтъра за стаята, а банята и терасата — техните раздели.
 */
export function roomProductsHref(id: RoomId): string {
  if (id === "banya") return "/banya";
  if (id === "terasa") return "/navan";
  return `/podove?pomeshtenie=${id}`;
}

export const rooms: Room[] = [
  { id: "spalnya", label: "Спалня", pin: { x: "18.4%", y: "28%" }, suits: ["Паркет", "Мокет", "Интериорни врати"] },
  { id: "banya", label: "Баня", pin: { x: "41.9%", y: "30.9%" }, suits: ["Плочки и фаянс", "Санитария", "Мебели за баня"] },
  { id: "kabinet", label: "Кабинет", pin: { x: "62.8%", y: "33.5%" }, suits: ["Ламинат", "Мокет на плочи", "Стенни панели"] },
  { id: "hol", label: "Хол", pin: { x: "20.3%", y: "56.2%" }, suits: ["Ламинат и паркет", "Стенни панели", "Интериорни врати"] },
  { id: "kuhnya", label: "Кухня", pin: { x: "47.7%", y: "59.6%" }, suits: ["Винил и PVC настилки", "Плочки", "Первази"] },
  { id: "koridor", label: "Коридор", pin: { x: "66.8%", y: "62%" }, suits: ["Ламинат", "Интериорни врати", "Стенни панели"] },
  { id: "terasa", label: "Тераса", pin: { x: "85.4%", y: "66.1%" }, suits: ["Декинг", "Изкуствена трева"] },
];

export const defaultRoom: RoomId = "hol";

/** „хола“, „кухнята“… — за „Подходящ вид за хола“ */
export const roomThe: Record<RoomId, string> = {
  spalnya: "спалнята",
  banya: "банята",
  kabinet: "кабинета",
  hol: "хола",
  kuhnya: "кухнята",
  koridor: "коридора",
  terasa: "терасата",
};

/** Причината в помощника, когато стаята идва само от вида на продукта (без „водоустойчив“ и т.н.) */
export const roomTypeReason = (id: RoomId) => `Подходящ вид за ${roomThe[id]}`;
