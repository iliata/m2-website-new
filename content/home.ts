/** Текстовете на началната страница. Фактите са от data/pages.json („За нас“, „Услуги“). */
import { placeholderImages } from "./placeholder-images";

export const hero = {
  title: ["Материалите,", "от които става дом."],
  lead: "Подове, стени, врати и баня от директен вносител. Вижте ги във вашата стая, после и на живо в шоурума.",
  primary: { label: "Разгледайте продуктите", href: "/produkti" },
  secondary: { label: "Вижте във вашата стая", href: "/vizualizator" },
  /**
   * Картата под заглавието (преглед В5): истинска серия от каталога, най-близка по вид до пода на снимката.
   * Снимката е 3D визуализация от макета, затова „като на снимката“, а не „на снимката“.
   */
  onPhoto: { label: "Като на снимката", variantId: "item-4021" },
} as const;

/** Лентата със силните страни */
export const strengths = [
  { title: "Директен вносител", text: "Без посредници между фабриката и вас" },
  { title: "Складове в София", text: "Много продукти са налични веднага" },
  { title: "Собствени монтажни екипи", text: "От огледа до последния перваз" },
  { title: "3D проект на баня", text: "Виждате банята си преди ремонта" },
] as const;

export const sectionsBlock = { title: "Какво търсите?", all: { label: "Всички продукти", href: "/produkti" } } as const;

export const finderBlock = {
  label: "Помощник за избор",
  title: "Не знаете как се казва? Кажете ни за стаята.",
  text: "Три въпроса на обикновен език. Без класове на износване и технически термини, тях ги знаем ние.",
  summary: "Търсим:",
  submit: "Покажете ми подходящите",
  href: "/pomoshtnik",
  /** На страницата на помощника (Фаза 3) */
  pageTitle: "Сменете отговорите, когато искате.",
  update: "Обновете резултатите",
} as const;

export const roomsBlock = {
  title: ["Влезте в стаята,", "която обзавеждате."],
  text: "Изберете помещение от къщата и вижте какво му подхожда, от пода до вратата.",
  selected: "Избрано помещение",
  cta: "Към продуктите",
} as const;

export const visualizerBlock = {
  label: "Визуализатор",
  title: "Сменете пода, преди да сте го купили.",
  text: "Качете снимка на вашата стая и пробвайте подове върху нея. Запазете резултата и ни го изпратете за оферта.",
  onFloor: "Подобен под:",
  upload: { label: "Качете снимка на стаята", href: "/vizualizator" },
  sample: "Примерна стая",
  /**
   * Петте пода на примерната стая (преглед В5). Снимките на стаята са 3D визуализации от макета; до всяка е
   * истинската серия от каталога, най-близка по цвят (сравнено по средния цвят на дъските от визуализатора).
   */
  floors: [
    { id: "natural", variantId: "item-8", swatch: placeholderImages.swatches[0], room: placeholderImages.roomFloors[0] },
    { id: "light", variantId: "item-4057", swatch: placeholderImages.swatches[1], room: placeholderImages.roomFloors[1] },
    { id: "honey", variantId: "item-847", swatch: placeholderImages.swatches[2], room: placeholderImages.roomFloors[2] },
    { id: "grey", variantId: "item-731", swatch: placeholderImages.swatches[4], room: placeholderImages.roomFloors[3] },
    { id: "dark", variantId: "item-75", swatch: placeholderImages.swatches[3], room: placeholderImages.roomFloors[4] },
  ],
} as const;

/**
 * Блокът „Ново в шоурума“ от макета (преглед В5). В изтеглените данни няма „ново“, затова показва истинските
 * промоции (отбелязани на стария сайт, със стара цена). „Ново в шоурума“ се връща, когато дойде списъкът.
 */
export const newBlock = {
  title: "На промоция в шоурума",
  all: { label: "Всички подове", href: "/podove" },
  count: 4,
} as const;

export const showroomBlock = {
  label: "Шоурум",
  title: "Елате да ги пипнете.",
  text: "Екранът не показва как дървото хваща светлината. В шоурума виждате материалите на дневна светлина и говорите с хората, които ги монтират.",
} as const;

export const brandsBlock = { label: "Марките, с които работим" } as const;
