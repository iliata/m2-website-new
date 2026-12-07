/**
 * Голямото меню в горната лента (DECISIONS.md, 2026-12-06, ред 8).
 * Разделите и редът идват от config/sections.ts; тук са връзките във всеки панел.
 * Категориите са истинските от каталога (първо ниво). Бройки не се пишат: те се менят с данните.
 */
import type { SectionId } from "@/config/sections";

export interface MenuPanel {
  /** Едно изречение на човешки език под името на раздела */
  lead: string;
  /** Връзката „Всички …“ */
  all: string;
  groups: { title: string; links: { label: string; href: string }[] }[];
  /** Картата със снимка вдясно */
  feature: { image: string; alt: string; title: string; text: string; href: string; action: string };
}

export const menuPanels: Record<SectionId, MenuPanel> = {
  floors: {
    lead: "Дърво, ламинат, винил и мокет за всяка стая у дома и в офиса.",
    all: "Всички подове",
    groups: [
      {
        title: "За дома",
        links: [
          { label: "Паркет", href: "/podove/parket" },
          { label: "Ламинат", href: "/podove/laminat" },
          { label: "Винил LVT и SPC", href: "/podove/lvt-spc-nastilki" },
          { label: "Хибриден паркет", href: "/podove/hibriden-parket" },
          { label: "Мокет", href: "/podove/moket" },
        ],
      },
      {
        title: "За офис и обекти",
        links: [
          { label: "PVC настилки", href: "/podove/pvc-nastilki" },
          { label: "Линолеум", href: "/podove/linoleum" },
          { label: "Спортни настилки", href: "/podove/sportni-nastilki" },
        ],
      },
      {
        title: "Към пода",
        links: [
          { label: "Первази", href: "/podove/pervazi" },
          { label: "Лайсни", href: "/podove/laysni" },
          { label: "Подложки", href: "/podove/podlozhki" },
        ],
      },
    ],
    feature: {
      image: "/img/staya/hol-shiroka.webp",
      alt: "Хол с бял диван и светъл паркет на рибена кост",
      title: "Вижте пода в своята стая",
      text: "Качете снимка или изберете примерна стая.",
      href: "/vizualizator",
      action: "Към визуализатора",
    },
  },
  walls: {
    lead: "Ламели, панели и облицовки, които сменят стаята за един ден.",
    all: "Всички стени",
    groups: [
      {
        title: "Облицовки",
        links: [
          { label: "Стенни облицовки", href: "/steni/stenni-oblitsovki" },
          { label: "Плочки и фаянс", href: "/banya/plochki-granitogres-i-fayans" },
        ],
      },
      {
        title: "По помещение",
        links: [
          { label: "За хола", href: "/pomeshtenia/hol" },
          { label: "За спалнята", href: "/pomeshtenia/spalnya" },
          { label: "За кухнята", href: "/pomeshtenia/kuhnya" },
        ],
      },
    ],
    feature: {
      image: "/img/sections/photo-walls.webp",
      alt: "Стена с релефен панел над дървен шкаф",
      title: "Пробвайте стена у дома",
      text: "Сменете стената на снимка от Вашата стая.",
      href: "/vizualizator",
      action: "Към визуализатора",
    },
  },
  doors: {
    lead: "Интериорни врати с каси и дръжки, които им подхождат.",
    all: "Всички врати",
    groups: [
      {
        title: "Врати",
        links: [
          { label: "Интериорни врати", href: "/vrati/interiorni-vrati" },
          { label: "Каси", href: "/vrati/kasi-za-interiorni-vrati" },
          { label: "Дръжки", href: "/vrati/drazhki-za-interiorni-vrati" },
        ],
      },
      {
        title: "По помещение",
        links: [
          { label: "За коридора", href: "/pomeshtenia/koridor" },
          { label: "За спалнята", href: "/pomeshtenia/spalnya" },
          { label: "За банята", href: "/pomeshtenia/banya" },
        ],
      },
    ],
    feature: {
      image: "/img/homepage/velia.webp",
      alt: "Интериорна врата в коридор",
      title: "Вижте вратата на място",
      text: "Сложете я върху снимка на Вашия коридор.",
      href: "/vizualizator",
      action: "Към визуализатора",
    },
  },
  bath: {
    lead: "Плочки, санитария и смесители за цялата баня.",
    all: "Всичко за банята",
    groups: [
      {
        title: "Баня",
        links: [
          { label: "Плочки, гранитогрес и фаянс", href: "/banya/plochki-granitogres-i-fayans" },
          { label: "Санитария и смесители", href: "/banya/sanitaren-fayans" },
        ],
      },
      {
        title: "Помощ",
        links: [
          { label: "Какво подхожда на банята", href: "/pomeshtenia/banya" },
          { label: "3D проект на баня", href: "/uslugi#3d-banya" },
        ],
      },
    ],
    feature: {
      image: "/img/sections/photo-bath.webp",
      alt: "Баня с бежови плочки и свободностояща вана",
      title: "Подредете банята",
      text: "Плочки и санитария в една картина.",
      href: "/vizualizator",
      action: "Към визуализатора",
    },
  },
  outdoor: {
    lead: "Декинг и изкуствена трева за терасата и двора.",
    all: "Всичко за навън",
    groups: [
      {
        title: "Навън",
        links: [
          { label: "Декинг", href: "/navan/deking" },
          { label: "Изкуствена трева", href: "/navan/izkustvena-treva" },
        ],
      },
      {
        title: "По помещение",
        links: [{ label: "За терасата", href: "/pomeshtenia/terasa" }],
      },
    ],
    feature: {
      image: "/img/sections/photo-outdoor.webp",
      alt: "Тераса с дървен декинг и шезлонги",
      title: "Елате да стъпите върху него",
      text: "Мострите са в шоурума на Симеоновско шосе 120.",
      href: "/shourum",
      action: "Към шоурума",
    },
  },
  pro: {
    lead: "За архитекти, дизайнери и строители: условия за обекти и инструменти.",
    all: "За професионалисти",
    groups: [
      {
        title: "За обекти",
        links: [
          { label: "Условия и запитване за обект", href: "/za-profesionalisti" },
          { label: "Инструменти Romus", href: "/za-profesionalisti/profesionalni-instrumenti-i-aksesoari-romus" },
        ],
      },
      {
        title: "Услуги",
        links: [
          { label: "Оглед и измерване", href: "/uslugi#ogled" },
          { label: "Монтаж", href: "/uslugi#montazh" },
          { label: "Доставка", href: "/uslugi#dostavka" },
        ],
      },
    ],
    feature: {
      image: "/img/staya/koridor-shiroka.webp",
      alt: "Коридор със стълба и паркет на рибена кост",
      title: "Запитване за обект",
      text: "Изпратете количествата, ще върнем оферта.",
      href: "/zapitvane",
      action: "Изпратете запитване",
    },
  },
};

export const menuText = {
  rooms: { label: "Помещения", href: "/pomeshtenia" },
  visualizer: { label: "Визуализатор", href: "/vizualizator" },
  promos: { label: "Промоции", href: "/kategorii/promotsii" },
  showroom: { label: "Шоурум", href: "/shourum" },
  inquiry: { label: "Запитване", href: "/zapitvane" },
  search: "Търсене",
  myRoom: "Моята стая",
  open: "Отворете менюто",
  close: "Затворете менюто",
  nav: "Основно меню",
  /** Кратко име на последния раздел в лентата: пълното е в панела */
  proShort: "Професионалисти",
} as const;
