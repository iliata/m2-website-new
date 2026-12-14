/**
 * Текстовете на каталога и страницата на серия (Фаза 3). Човешки език (правило 2), без измислени факти (правило 3).
 */
import type { SectionId } from "@/config/sections";
import type { FinishId, TileShape } from "@/lib/catalog/bath";
import type { FlagId, UnknownKey } from "@/lib/catalog/query";

/** Кратък текст под заглавието на раздела */
export const sectionLead: Record<SectionId, string> = {
  floors: "Ламинат, паркет, винил и мокет. Филтрирайте по това как живеете, а не по технически класове.",
  walls: "Стенни панели, ламели и облицовки за всекидневна, спалня и офис.",
  doors: "Интериорни врати, каси и дръжки. Изберете колекция или потърсете модела по име.",
  bath: "Плочки, санитария, смесители и мебели за баня от водещите производители.",
  outdoor: "Декинг, външна облицовка и изкуствена трева за тераса, двор и около басейна.",
  pro: "Инструменти и аксесоари Romus за монтажници и фирми.",
};

/**
 * Кратък текст под заглавието на категорията вместо първото изречение от стария сайт, където то е реклама
 * („ключов архитектурен елемент“, „безкрайни възможности“) или е остаряло (ламинатът: старият текст назовава
 * три марки, а в каталога са повече — марките са във филтъра). Само факти от данните и от стария текст;
 * техническият термин е в скоби след думите (правило 2). Ключ: адресът на категорията.
 */
export const categoryLead: Record<string, string> = {
  laminat:
    "Дъски с вид на дърво, плочи с вид на камък и бетон и модел за редене на рибена кост. Повечето серии са за дом с деца и домашни любимци (клас 32, AC4), по-здравите са и за офис и магазин (AC5 и AC6). Някои понасят влагата в кухня и коридор или стават за подово отопление: вижте филтрите.",
  "interiorni-vrati":
    "Панелни, модулни, стъклени и сгъваеми врати за всяка стая, с покритие от фолио, ламинат или боя. Изберете колекция или потърсете модела по име, а цветовете вижте на живо в шоурума.",
  "plochki-granitogres-i-fayans":
    "Плочки за под и стени. Гранитогресът е плътен и здрав и издържа на студ (студоустойчив), затова става и за под. Фаянсът е по-лек и е за стени в баня и кухня.",
  "sanitaren-fayans":
    "Всичко за банята без плочките: тоалетни чинии, умивалници, смесители, душове, вани, мебели, аксесоари и части. Изберете подкатегория или разгледайте всичко.",
  smesiteli: "Смесители за умивалник, вана, душ и биде: стоящи, стенни и за вграждане.",
  "dushove-i-dush-sistemi": "Душ системи, пити, ръчни душове, шлаухи и държачи.",
  "paravani-i-dush-kabini": "Душ кабини, паравани и поддушови корита.",
  vani: "Вани и принадлежности към тях.",
  mebeli: "Шкафове, модули и огледала за баня, с умивалник и без.",
  aksesoari: "Закачалки, държачи, поставки, дозатори и други аксесоари за баня.",
  "kazancheta-i-strukturi": "Структури за вграждане, казанчета и бутони за тоалетна.",
  "chasti-za-vgrazhdane": "Тела за вграждане на смесители и душове, които остават в стената.",
  sifoni: "Сифони и изпразнители за умивалник, вана и душ.",
  "rezervni-chasti": "Пълнещи механизми, ъглови вентили, филтри и други резервни части.",
  "toaletni-chinii": "Тоалетни чинии за стена и за под. Промо комплектите с тоалетна, структура и седалка са в „Промо комплекти“.",
};

/**
 * Вид на продукта за човек, в единствено число: стои на всяка карта и на продуктовата страница, за да е ясно
 * какво се продава, дори когато снимката е на стая или двор. Ключ: адресът (slug) на категорията от данните.
 * Източник с готов вид на продукта (Gensoft) го подава направо в Series.productType и тази таблица не се ползва.
 *  - `null`: категорията не казва какъв е продуктът („Други“) → гледа се по-горната;
 *  - `inName`: по-точен вид, само когато думата я има в името на продукта („… 60/60 гранитогрес“).
 * Категория, която я няма тук, излиза с името си от данните; колекциите с латински имена (вратите) се
 * прескачат до по-горната категория (lib/catalog/product-type.ts).
 */
export const productTypes: Record<string, string | null | { label: string; inName: string[] }> = {
  laminat: "Ламинат",
  parket: "Паркет",
  "trisloen-parket": "Трислоен паркет",
  "dvusloen-parket": "Двуслоен паркет",
  "mnogosloen-parket": "Многослоен паркет",
  "hibriden-parket": "Хибриден паркет",
  "lvt-spc-nastilki": "Винилова настилка",
  "pvc-nastilki": "PVC настилка",
  linoleum: "Линолеум",
  moket: "Мокет",
  "moket-na-rolka": "Мокет на ролка",
  "moket-na-plochi": "Мокет на плочи",
  "printiran-moket": "Принтиран мокет",
  "sportni-nastilki": "Спортна настилка",
  "kauchukova-nastilka": "Каучукова настилка",
  "pvc-sportna-nastilka": "PVC спортна настилка",
  "izkustvena-treva": "Изкуствена трева",
  deking: "Декинг",
  "deking-deking": "Декинг",
  podlozhki: "Подложка за под",
  pervazi: "Перваз",
  laysni: "Лайсна",
  "profesionalni-instrumenti-i-aksesoari-romus": "Инструменти и аксесоари",
  "stenni-oblitsovki": "Стенна облицовка",
  paneli: "Стенен панел",
  "darveni-3d-paneli": "Дървен 3D панел",
  "pvc-rolki": "PVC облицовка за стена",
  "plochki-granitogres-i-fayans": { label: "Плочка", inName: ["Гранитогрес", "Фаянс"] },
  "sanitaren-fayans": "Санитария",
  "toaletni-chinii": "Тоалетна чиния",
  "kazancheta-i-strukturi": { label: "Казанче и структура", inName: ["Казанче", "Структура"] },
  "chasti-za-vgrazhdane": "Част за вграждане",
  "sedalki-i-kapatsi": "Седалка за тоалетна",
  bideta: "Биде",
  pisoari: "Писоар",
  umivalnitsi: "Умивалник",
  sifoni: "Сифон",
  smesiteli: "Смесител",
  "dushove-i-dush-sistemi": "Душ",
  vani: "Вана",
  "paravani-i-dush-kabini": { label: "Параван и душ кабина", inName: ["Параван", "Душ кабина"] },
  mebeli: "Мебел за баня",
  aksesoari: "Аксесоар за баня",
  "rezervni-chasti": "Резервна част",
  "promo-komplekti": "Промо комплект",
  drugi: null,
  "interiorni-vrati": "Интериорна врата",
  "kasi-za-interiorni-vrati": "Каса за врата",
  "drazhki-za-interiorni-vrati": "Дръжка за врата",
  "drazhki-za-stakleni-vrati": "Дръжка за стъклена врата",
};

/** Аксесоарите не се смесват с подовете в „Всички“; имат свои чипове след подовете */
/** Промоциите показват сериите с промоционална цена; промо комплектите с тоалетна са с обикновена цена и стоят в своя подкатегория от стария сайт (решения 71, 88) */
export const promoKitsLink = { text: "Промо комплектите с тоалетна, структура и седалка са в отделна подкатегория.", label: "Вижте промо комплектите", href: "/banya/sanitaren-fayans/promo-komplekti" };

export const accessoryCategories = ["podlozhki", "pervazi", "laysni"];
/** Видът на аксесоарите към облицовките (ъгли, профили, лепила, грунд): в „Панели“ на стария сайт, без място в списъците (решение № 88) */
export const accessoryProductType = "Аксесоар за облицовка";

/** Филтрите с всички характеристики (решение 3) — само там, където данните ги имат */
export const filtersBySection: Record<
  SectionId,
  {
    flags: boolean;
    tone: boolean;
    room: boolean;
    search: boolean;
    collection: boolean;
    /** „Покритие“ (преглед В1) */
    finish?: boolean;
    /** „Вид“ на плочките по размера (преглед В1) */
    tileShape?: boolean;
    /** Подвидовете (Смесители, Душове …) и на страницата на целия раздел, не само в категорията */
    subsOnSection?: boolean;
  }
> = {
  floors: { flags: true, tone: true, room: true, search: false, collection: false },
  walls: { flags: false, tone: true, room: false, search: false, collection: false },
  outdoor: { flags: false, tone: true, room: false, search: false, collection: false },
  doors: { flags: false, tone: false, room: false, search: true, collection: true },
  bath: { flags: false, tone: false, room: false, search: true, collection: false, finish: true, tileShape: true, subsOnSection: true },
  pro: { flags: false, tone: false, room: false, search: true, collection: false },
};

export const flagLabels: Record<FlagId, string> = {
  "kuhnya-banya": "За кухня и баня",
  "deca-lyubimtsi": "За деца и домашни любимци",
  otoplenie: "С подово отопление",
};

/** „Още N продукта без информация за …“ */
export const unknownLabels: Record<UnknownKey, string> = {
  "kuhnya-banya": "влагата",
  "deca-lyubimtsi": "издръжливостта",
  otoplenie: "подовото отопление",
  ton: "цвета",
  pomeshtenie: "помещението",
  forma: "размера",
};

/** Покритието в Банята — групите (lib/catalog/bath.ts събира 28-те изписвания от данните в тях) */
export const finishLabels: Record<FinishId, string> = {
  hrom: "Хром",
  cherno: "Черно",
  grafit: "Графит",
  byalo: "Бяло",
  sivo: "Сиво",
  stomana: "Стомана и никел",
  zlato: "Злато и месинг",
  "rozovo-zlato": "Розово злато",
  bronz: "Бронз",
  darvo: "Дърво",
};

/** Вид плочка по размера */
export const tileShapeLabels: Record<TileShape, string> = {
  kvadratni: "Квадратни",
  pravoagalni: "Правоъгълни",
  daska: "Тип дъска (дълги и тесни)",
};

export const catalogText = {
  breadcrumbHome: "Начало",
  all: "Всички",
  accessories: "Аксесоари",
  groups: { type: "Вид", flags: "Подходящ за", tone: "Цвят" },
  brand: { label: "Марка", any: "Всички марки" },
  room: { label: "Помещение", any: "Всички помещения" },
  collection: { label: "Колекция", any: "Всички колекции" },
  finish: { label: "Покритие", any: "Всяко покритие" },
  kind: { label: "Вид", any: "Всички видове" },
  tileShape: "Вид плочка",
  search: { label: "Търсене в раздела", placeholder: "Име или код на модела", submit: "Търсене" },
  apply: "Покажи",
  sort: {
    label: "Подреди",
    options: [
      { id: "rec", label: "Препоръчани" },
      { id: "asc", label: "Цена: ниска към висока" },
      { id: "desc", label: "Цена: висока към ниска" },
    ],
  },
  count: (n: number) => (n === 1 ? "1 продукт" : `${n.toLocaleString("bg-BG")} продукта`),
  unknownNote: (n: number, what: string) =>
    `Още ${n.toLocaleString("bg-BG")} ${n === 1 ? "продукт" : "продукта"} без информация за ${what} — уточнете в шоурума`,
  unknownShow: "Покажете ги",
  unknownTag: "Уточнете в шоурума",
  /** Не знаем за 2+ от избраните филтри (преглед В4) */
  partialNote: (n: number) =>
    `Още ${n.toLocaleString("bg-BG")} ${n === 1 ? "продукт" : "продукта"} без пълна информация за избраното — уточнете в шоурума`,
  partialTag: "Без пълна информация",
  more: (n: number) => `Покажете още ${n}`,
  priceOnRequest: "Цена при запитване",
  /** след всяка цена (решение 50) */
  vat: "с ДДС",
  /** пред цена, която е най-ниската възможна: „от 576,00 € с ДДС“ */
  priceFromWord: "от",
  /** зачертаната стара цена до промоционалната (за екранния четец) */
  oldPrice: "Редовна цена",
  /** Наличност не се показва никога (решение 41) */
  tags: { promo: "Промоция" },
  noPhoto: "Снимката идва скоро",
  /** Описание на снимката (alt): „Декинг Labor Legno Hyperdeck, Soft Brushed Bronzo“; сцената си казва, че е сцена */
  photoAlt: (type: string, name: string, role: "product" | "scene" | "unknown") =>
    `${type}: ${name}${role === "scene" ? " (снимка в обстановка)" : ""}`,
  /** Над името на картата и на продуктовата страница: „Декинг · Labor Legno“ */
  typeLine: (type: string, brand?: string | null) => (brand ? `${type} · ${brand}` : type),
  colors: (n: number, kind: "colors" | "finishes" | "variants") =>
    kind === "colors" ? `${n} цвята` : kind === "finishes" ? `${n} покрития` : `${n} варианта`,
  empty: {
    title: "Нямаме продукт с точно тази комбинация.",
    text: "Махнете един от филтрите или ни се обадете — често имаме още модели в шоурума.",
    reset: "Изчистете филтрите",
  },
  promo: {
    text: "Не сте сигурни за цвета? Вижте го във Вашата стая.",
    cta: "Към визуализатора",
    href: "/vizualizator",
    alt: "Всекидневна със син диван и светъл дъбов под",
  },
  helper: {
    title: "В каталога има стотици подове. Не е нужно да ги гледате всичките.",
    text: "Отговорете на три въпроса за стаята и ще Ви покажем само подходящите.",
    cta: "Помощник за избор",
    href: "/pomoshtnik",
  },
} as const;

export const seriesText = {
  /** „/м² с ДДС“ под голямата сума; мярката е точно от данните (решение 51) */
  perUnit: (unit?: string) => (unit ? `/${unit} с ДДС` : "с ДДС"),
  oldPrice: "Преди",
  color: "Цвят",
  finish: "Покритие",
  variant: "Вариант",
  format: "Размер",
  inquiry: "Изпратете запитване",
  /** продукт без цена: действието вместо мъртъв надпис (жалба T06) */
  askPrice: "Поискайте цена",
  /** под цената: датата на последното опресняване на цените (DECISIONS.md № 140) */
  pricesAsOf: (date: string) => `Цени към ${date}`,
  askPriceNote: "Цената на този продукт се дава от наш консултант. Отговаряме с цена с ДДС.",
  askPriceMessage: (name: string) => `Моля, изпратете ми цена за ${name}.`,
  /** без измислени срокове (жалба T01); сменя се от панела: „Фирма и правни текстове“ */
  delivery: "Срок на доставка: уточняваме го при запитване, според продукта и количеството.",
  seeInRoom: "Виж в моята стая",
  seeInRoomHref: "/vizualizator",
  showroom: {
    title: "Вижте мострата на живо.",
    before: (address: string) => `Шоурум: ${address}. Обадете се на `,
    after: " и ще я приготвим за Вас.",
  },
  /** Цветовете на вратите са английски имена от производителя: показваме само броя (SeriesView, factRows) */
  doorColors: (n: number) => `${n} цвята, мострите са в шоурума`,
  facts: "Какво трябва да знаете",
  more: "Повече за продукта",
  from: "Данните са от производителя и от стария ни сайт. Ако нещо липсва, попитайте ни.",
  /** аксесоарите към стенния панел (решение 68) */
  accessories: "Аксесоари към облицовката",
  similar: { floors: "Подобни подове", walls: "Подобни стени", outdoor: "Подобни продукти", doors: "Подобни врати", bath: "Подобни продукти", pro: "Подобни продукти" } as Record<SectionId, string>,
  similarAll: (section: string) => `Всички: ${section.toLowerCase()}`,
  collection: (name: string) => `Още от колекция ${name}`,
  noPhoto: "Снимката идва скоро",
} as const;

export const helperText = {
  title: "Помощник за избор",
  lead: "Кажете ни за стаята и ще Ви покажем само подовете, за които знаем със сигурност, че стават.",
  start: "Изберете стая и какво е важно за Вас — резултатите ще се появят тук.",
  summary: "Търсим:",
  results: "Подходящите за Вас",
  resultsNote: (n: number) => (n === 1 ? "1 под, който отговаря на всичко" : `${n.toLocaleString("bg-BG")} пода, които отговарят на всичко`),
  none: "Нямаме под, за който да сме сигурни, че отговаря на всичко.",
  noneText: "Обадете се или елате в шоурума — ще Ви покажем какво имаме, включително модели, които още не са на сайта.",
  almost: "Почти подходящи",
  almostNote: "Отговарят на всичко, което знаем, но за някои неща нямаме данни — уточнете ги в шоурума или по телефона. Най-отдолу са тези без пълна информация.",
  unknown: (what: string[]) => `Не знаем: ${what.join(", ")}`,
  more: "Покажете още",
} as const;

/** Страницата на колекция и връзките към нея (DECISIONS.md № 139). Текстът е само от данните: брой, марка, категория. */
export const collectionText = {
  kicker: "Колекция",
  lead: (count: number, name: string, brand: string, list: string) =>
    `${count} ${count === 1 ? "продукт" : "продукта"} от колекцията ${name}${brand ? ` на ${brand}` : ""} в „${list}“. Изберете модел, за да видите размерите, покритието и цената му.`,
  sharedLabel: "Общо за всички модели в колекцията",
  /** редове от таблицата на стария сайт, които не описват колекцията */
  skipShared: ["Производител", "Колекция", "Тип"] as readonly string[],
  back: (list: string) => `Всички в „${list}“`,
  title: (label: string, list: string) => `${label} — ${list}`,
  description: (count: number, label: string, list: string) => `Колекция ${label}: ${count} продукта в „${list}“. Вижте ги в шоурума на М2 Флорингс в София.`,
  /** на страницата на продукт */
  crumb: (label: string) => `Колекция ${label}`,
  moreTitle: (label: string) => `Още от колекцията ${label}`,
  moreAll: (count: number) => `Вижте всички ${count} в колекцията`,
};
