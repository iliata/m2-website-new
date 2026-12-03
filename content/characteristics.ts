/**
 * Човешките имена на характеристиките (CLAUDE.md, правило 2). Техническият термин е само пояснение.
 * Същите текстове се ползват в списъка за преглед (data/review/review.csv): поправките се пишат с тези думи.
 */
import type { Durability, Material, Moisture, PlankKind, RoomKey, Tone } from "@/lib/catalog/types";

export const characteristicNames = {
  material: "Материал",
  plankKind: "Вид",
  rooms: "Помещения",
  durability: "Издръжливост",
  moisture: "Влага",
  underfloorHeating: "Подово отопление",
  thicknessMm: "Дебелина",
  tone: "Цвят",
  brand: "Марка",
} as const;

export const durabilityLabels: Record<Durability, string> = {
  bedroom: "За спалня",
  home: "За целия дом",
  family: "За дом с деца и домашни любимци",
  commercial: "За офис и магазин",
};

export const moistureLabels: Record<Moisture, string> = {
  none: "Не е за влажни помещения",
  kitchen: "За кухня и коридор",
  bathroom: "За баня",
};

export const toneLabels: Record<Tone, string> = {
  white: "Бял",
  light: "Светъл",
  natural: "Естествен",
  grey: "Сив",
  dark: "Тъмен",
};

export const plankKindLabels: Record<PlankKind, string> = {
  narrow: "Тясна дъска",
  wide: "Широка дъска",
  herringbone: "Рибена кост",
  tile: "Плочка",
};

export const materialLabels: Record<Material, string> = {
  laminate: "Ламинат",
  parquet: "Паркет",
  hybrid: "Хибриден паркет",
  vinyl: "Винил (LVT / SPC)",
  pvc: "PVC настилка",
  linoleum: "Линолеум",
  carpet: "Мокет",
  sport: "Спортна настилка",
  decking: "Декинг",
  turf: "Изкуствена трева",
  "wall-panel": "Стенни панели",
  "wall-3d": "Дървени 3D панели",
  "wall-pvc": "PVC облицовка за стена",
  underlay: "Подложка",
  skirting: "Перваз",
  profile: "Лайсна / профил",
  ceramic: "Плочки (гранитогрес и фаянс)",
  door: "Врата",
  bath: "За баня",
  tool: "Инструмент",
};

export const roomLabels: Record<RoomKey, string> = {
  spalnya: "Спалня",
  banya: "Баня",
  kabinet: "Кабинет",
  hol: "Хол",
  kuhnya: "Кухня",
  koridor: "Коридор",
  terasa: "Тераса",
};

export const yesNo = { yes: "Да", no: "Не" } as const;
