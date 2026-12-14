/**
 * Текстовете на филтрите, подредбата и търсенето в списъците (DECISIONS.md № 131). Кои стойности има, решават
 * данните (lib/catalog/facets/build.ts); тук са само имената за хората, обясненията на термините и редът.
 * Обясненията са същите като в картата с характеристики и в конфигуратора на врати: нищо ново не се твърди.
 */
import type { Sort } from "@/lib/catalog/facets/types";

export interface FacetText {
  label: string;
  /** „Какво е това?“ — кратко обяснение на термина */
  help?: string;
  /** най-малкият дял продукти със стойност, за да се покаже групата; без него важи общият праг */
  min?: number;
  /** показва „още N без данни“ и позволява да се покажат */
  unknown?: boolean;
  /** как се казва липсата на данни в бележката: „без данни за …“ */
  unknownAbout?: string;
}

/** Общият праг: група се показва, когато поне толкова от продуктите в категорията имат стойност (задачата: 60%) */
export const FACET_MIN = 0.6;

/** Редът на групите в панела; първите видими са отворени */
export const facetOrder = [
  "razdel", "kategoria", "vid", "ton", "pokritie", "za", "marka", "promo", "klas", "ac", "debelina", "shirina", "forma", "razmer", "izgled",
  "montazh", "material", "oblik", "funktsii", "rakohvatki", "liniya", "kolektsiya", "otvaryane", "falts", "staklo",
  "shirina-krilo", "krilo", "pomeshtenie", "obekt",
] as const;

/** Колко групи са отворени по подразбиране (без цената, която е винаги отворена) */
export const FACETS_OPEN = 6;

export const facetText: Record<string, FacetText> = {
  razdel: { label: "Раздел", min: 0 },
  kategoria: { label: "Категория", min: 0 },
  vid: { label: "Вид продукт", min: 0 },
  marka: { label: "Марка", min: 0 },
  // „да“ свойства: в данните има само положителните случаи, затова прагът не важи, а липсата се казва открито
  promo: { label: "Промоция", min: 0 },
  za: { label: "Подходящ за", min: 0, unknown: true, unknownAbout: "тази употреба" },
  // „дървесен“ и „каменен“ вид се знаят само за част от продуктите: групата се показва, където поне 30% го имат
  izgled: { label: "Външен вид", min: 0.3 },
  staklo: { label: "Стъкло", min: 0, unknown: true, unknownAbout: "стъклото", help: "Видовете стъкло, с които се предлага крилото. За марките без тези данни питайте в шоурума." },
  ton: { label: "Цвят и тон", unknown: true, unknownAbout: "цвета" },
  // монтажът и покритието са най-търсените признаци в банята (окачена тоалетна, черен смесител): прагът е 50%,
  // защото липсата на данни се казва открито („още N без данни“) и те могат да се покажат с едно докосване
  pokritie: { label: "Цвят и покритие", min: 0.5, unknown: true, unknownAbout: "покритието" },
  pomeshtenie: { label: "Стая", unknown: true, unknownAbout: "стаята" },
  obekt: { label: "Подходящо за обект", min: 0 },
  klas: {
    label: "Клас на употреба", unknown: true, unknownAbout: "класа",
    help: "Класът на употреба показва за какво натоварване е предназначен подът: 21–23 са за дома, 31–34 за офиси и магазини, 41–43 за леко индустриални помещения.",
  },
  ac: {
    label: "Клас на износване (AC)", unknown: true, unknownAbout: "класа на износване",
    help: "AC се отнася до устойчивостта на повърхността на ламината на изтриване. По-голямото число издържа повече ходене.",
  },
  debelina: {
    label: "Обща дебелина", unknown: true, unknownAbout: "дебелината",
    help: "Дебелината на цялото изделие, включително вградена подложка, когато тя е отчетена в данните. Износващият слой е отделна, много по-тънка мярка.",
  },
  shirina: { label: "Ширина на дъската", unknown: true, unknownAbout: "ширината" },
  forma: { label: "Форма", unknown: true, unknownAbout: "формата" },
  razmer: { label: "Размер на плочката", unknown: true, unknownAbout: "размера" },
  montazh: { label: "Монтаж", min: 0.5, unknown: true, unknownAbout: "монтажа", help: "Как се закрепва изделието: стоящо на пода или върху плот, на стената, или вградено в стената." },
  material: { label: "Материал", unknown: true, unknownAbout: "материала" },
  oblik: { label: "Форма", unknown: true, unknownAbout: "формата" },
  funktsii: { label: "Функции", unknown: true, unknownAbout: "функциите" },
  rakohvatki: { label: "Управление", unknown: true, unknownAbout: "управлението" },
  kolektsiya: { label: "Колекция" },
  liniya: { label: "Линия", unknown: true, unknownAbout: "линията" },
  otvaryane: { label: "Начин на отваряне", unknown: true, unknownAbout: "отварянето" },
  falts: {
    label: "Фалц", unknown: true, unknownAbout: "фалца",
    help: "Фалцът е стъпало по ръба на крилото, с което то застъпва касата. С фалц пантите се виждат; без фалц крилото е в една равнина с касата и пантите са скрити.",
  },
  "shirina-krilo": { label: "Ширина на крилото", unknown: true, unknownAbout: "ширината" },
  krilo: { label: "Вид на крилото", unknown: true, unknownAbout: "крилото", help: "Крилото е подвижната част на вратата, която отваряте и затваряте." },
};

export const sortLabels: Record<Sort, string> = {
  rec: "Препоръчани",
  asc: "Цена: от ниска към висока",
  desc: "Цена: от висока към ниска",
  novi: "Нови",
};

/** Ширината на дъската: групи с ясни граници (в данните ширините са десетки различни числа) */
export const widthBands: { v: string; l: string; max: number }[] = [
  { v: "do-13", l: "До 13 см", max: 130 },
  { v: "13-20", l: "13–20 см", max: 200 },
  { v: "20-30", l: "20–30 см", max: 300 },
  { v: "nad-30", l: "Над 30 см", max: Infinity },
];

export const filterText = {
  title: "Филтри",
  openButton: "Филтри и подредба",
  sort: "Подредба",
  price: "Цена с ДДС",
  priceFrom: "От",
  priceTo: "До",
  priceUnit: "Цената е за",
  priceRange: (min: string, max: string, unit: string) => `В този списък: от ${min} до ${max} €/${unit}`,
  priceInvalid: "Горната граница трябва да е поне колкото долната.",
  noPriceNote: "Продуктите с цена при запитване не влизат в подбора по цена.",
  help: "Какво е това?",
  searchIn: (label: string) => `Търсете в „${label}“`,
  searchNone: "Няма съвпадения.",
  showAll: (n: number) => `Покажете всички ${n}`,
  showLess: "По-малко",
  clearAll: "Изчисти всички",
  clearGroup: "Изчисти",
  chosen: "Избрани филтри",
  remove: (label: string) => `Махнете филтъра ${label}`,
  apply: (count: string) => `Покажи ${count}`,
  close: "Затворете филтрите",
  loading: "Зареждаме филтрите…",
  failed: "Филтрите не се заредиха. Проверете връзката и опитайте отново.",
  retry: "Опитайте отново",
  updating: "Обновяваме резултатите…",
  count: (n: number) => (n === 1 ? "1 продукт" : `${n.toLocaleString("bg-BG")} продукта`),
  results: "Продукти в списъка",
  sheetTitle: "Филтри и подредба",
  activeFilters: (n: number) => `избрани филтри: ${n}`,
  pages: "Страници на списъка",
  view: { label: "Изглед на снимките", product: "Мостри", scene: "Фотографии" },
  /** изгледът на списъка (DECISIONS.md № 139) */
  show: { label: "Подреждане на списъка", collections: "По колекции", products: "Всички продукти" },
  collection: {
    /** „12 модела“, „3 от 12 декора“ */
    models: (matched: number, total: number, noun: "model" | "decor" | "product") => {
      const word = noun === "model" ? (total === 1 ? "модел" : "модела") : noun === "decor" ? (total === 1 ? "декор" : "декора") : total === 1 ? "продукт" : "продукта";
      return matched < total ? `${matched} от ${total} ${word}` : `${total} ${word}`;
    },
    open: "Вижте колекцията",
    photoAlt: (name: string) => `Колекция ${name}`,
    drawn: "Чертежите са ориентировъчни",
    other: "Други",
    summary: (collections: number, singles: number) =>
      `${collections === 1 ? "1 колекция" : `${collections.toLocaleString("bg-BG")} колекции`}${singles ? ` и ${singles === 1 ? "1 отделен продукт" : `${singles.toLocaleString("bg-BG")} отделни продукта`}` : ""}`,
  },
  textSearch: { label: "Име или код", submit: "Търсете в списъка" },
  unknown: (count: string, about: string) => `Още ${count} без данни за ${about}`,
  unknownShow: "Покажете и тях",
  empty: {
    title: "Няма продукти с всички избрани филтри",
    text: "Махнете един от филтрите по-долу, за да видите продукти.",
    remove: (label: string, count: string) => `Без „${label}“: ${count}`,
    none: "Няма продукти и без отделните филтри. Изчистете всички и започнете отначало.",
  },
  page: (page: number, pages: number) => `Страница ${page} от ${pages}`,
  prev: "← Предишна",
  next: "Следваща →",
  variants: (n: number, label?: string) => (label === "Модел" ? `${n} ${n === 1 ? "модел" : "модела"}` : `${n} варианта`),
  viewProduct: "Вижте продукта",
  viewPattern: "Вижте шарката",
} as const;
