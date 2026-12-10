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

/** Разделите с панел в лентата. „За професионалисти“ няма (решение на собственика, 2026-12-07): страницата му се стига от долната част. */
export type MenuSectionId = Exclude<SectionId, "pro">;

export const menuPanels: Record<MenuSectionId, MenuPanel> = {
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
          { label: "Аксесоари за облицовки", href: "/steni/aksesoari-za-oblitsovki" },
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
    lead: "Плочки, санитария, смесители и обзавеждане за цялата баня.",
    all: "Всичко за банята",
    groups: [
      {
        title: "Плочки и санитарен фаянс",
        links: [
          { label: "Плочки и фаянс", href: "/banya/plochki-granitogres-i-fayans" },
          { label: "Тоалетни чинии", href: "/banya/sanitaren-fayans/toaletni-chinii" },
          { label: "Умивалници", href: "/banya/sanitaren-fayans/umivalnitsi" },
          { label: "Седалки и капаци", href: "/banya/sanitaren-fayans/sedalki-i-kapatsi" },
          { label: "Комплекти с тоалетна", href: "/banya/sanitaren-fayans/komplekti" },
          { label: "Целият санитарен фаянс", href: "/banya/sanitaren-fayans" },
        ],
      },
      {
        title: "Душ и вана",
        links: [
          { label: "Смесители", href: "/banya/smesiteli" },
          { label: "Душове и душ системи", href: "/banya/dushove-i-dush-sistemi" },
          { label: "Душ кабини и паравани", href: "/banya/paravani-i-dush-kabini" },
          { label: "Вани", href: "/banya/vani" },
        ],
      },
      {
        title: "Обзавеждане",
        links: [
          { label: "Мебели за баня", href: "/banya/mebeli" },
          { label: "Огледала", href: "/banya/ogledala" },
          { label: "Аксесоари за баня", href: "/banya/aksesoari" },
        ],
      },
      {
        title: "Монтаж и части",
        links: [
          { label: "Структури и казанчета", href: "/banya/kazancheta-i-strukturi" },
          { label: "Тела за вграждане", href: "/banya/chasti-za-vgrazhdane" },
          { label: "Сифони", href: "/banya/sifoni" },
          { label: "Резервни части", href: "/banya/rezervni-chasti" },
        ],
      },
      {
        title: "Помощ",
        links: [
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
    lead: "Декинг, външна облицовка и изкуствена трева за терасата и двора.",
    all: "Всичко за навън",
    groups: [
      {
        title: "Навън",
        links: [
          { label: "Декинг", href: "/navan/deking" },
          { label: "Външна облицовка", href: "/navan/vanshna-oblitsovka" },
          { label: "Изкуствена трева", href: "/navan/izkustvena-treva" },
        ],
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
};

export const menuText = {
  /** „По вид обект“ (DECISIONS.md № 46, № 54): на мястото на „Помещения“; панелът е segmentPanel по-долу */
  segments: { label: "По вид обект", href: "/obekti" },
  visualizer: { label: "Визуализатор", href: "/vizualizator" },
  promos: { label: "Промоции", href: "/kategorii/promotsii" },
  showroom: { label: "Шоурум", href: "/shourum" },
  inquiry: { label: "Запитване", href: "/zapitvane" },
  search: "Търсене",
  myRoom: "Моят проект",
  open: "Отворете менюто",
  close: "Затворете менюто",
  nav: "Основно меню",
} as const;

/**
 * Панелът „По вид обект“ в горната лента (по примера на менюто по сегменти при производителите на настилки, без
 * техния текст). Видовете обекти и снимките са в content/segments.ts.
 */
export const segmentPanel = {
  lead: "Дом, офис, училище, болница, хотел, магазин, спорт или склад: показваме продуктите, които производителите посочват за всеки от тях.",
  all: "Всички видове обекти",
  groups: ["За дома и работата", "За обществени и спортни сгради"],
  feature: {
    title: "Не знаете откъде да започнете?",
    text: "Помощникът пита за помещението и предлага подходящи подове.",
    href: "/pomoshtnik",
    action: "Към помощника",
  },
} as const;
