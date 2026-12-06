/**
 * Текстовете и подредбата на началната страница (DECISIONS.md, 2026-12-06, редове 5–7).
 * Ред на разказа: чувство → материали → „Пробвайте в своята стая“ → помощ по помещение → доказателства → шоурум.
 * Продуктите в първия екран са истински варианти от каталога: името и цената идват от данните, тук е само кой.
 */

/** Първият екран: една стая, в която при скрол се сменят подът, стената и вратата. */
export const frontHero = {
  label: "Шоурум за подове, стени, врати и баня · София",
  title: ["Материали,", "които искате", "да докоснете."],
  lead: "Изберете ги тук. Елате да ги усетите на живо.",
  primary: { label: "Посетете шоурума", href: "/shourum" },
  secondary: { label: "Пробвайте в своята стая", href: "/vizualizator" },
  scrollHint: "Превъртете и стаята се сменя",
  /** Кадърът, с който започва стаята. Кадрите се правят от слоевете на примерната стая (docs/ROOMS2.md). */
  base: { image: "/img/hero/hol-1.webp", alt: "Светъл хол с дървен под, диван, кресло и растение" },
  /**
   * Стъпките: всяка сменя една част от стаята. `variantId` е истински вариант от каталога.
   * `kind` е надписът пред името на продукта.
   */
  steps: [
    { kind: "Под", variantId: "item-1652", image: "/img/hero/hol-1.webp" },
    { kind: "Под", variantId: "item-4039", image: "/img/hero/hol-2.webp" },
    { kind: "Стена", variantId: "item-2849", image: "/img/hero/hol-3.webp" },
    { kind: "Врата", variantId: "item-10029", image: "/img/hero/hol-4.webp" },
  ],
  end: {
    title: ["Снимката показва цвета.", "Ръката усеща дървото."],
    text: "Мострите Ви чакат в шоурума на Симеоновско шосе 120.",
    action: { label: "Планирайте посещение", href: "/shourum" },
  },
} as const;

/**
 * Доказателствата. Само това, което знаем от стария сайт („За нас“, „Услуги“).
 * Фактите с `value: null` чакат собственика (година на основаване, площ на шоурума): не се показват, докато са празни.
 */
export const frontProofs = [
  { id: "import", title: "Директен вносител", text: "Работим направо с производителите, без посредници." },
  { id: "measure", title: "Оглед и измерване", text: "Идваме на място и смятаме количеството." },
  { id: "install", title: "Собствени монтажни екипи", text: "Монтираме това, което сте избрали при нас." },
  { id: "stock", title: "Складове в София", text: "Материалите тръгват от нашите складове." },
] as const;

export const frontFacts: { label: string; value: string | null }[] = [
  { label: "на пазара от", value: null },
  { label: "кв. м шоурум", value: null },
];

export const frontMaterials = {
  label: "Материалите",
  title: ["От пода", "до последния детайл"],
  text: "Пет раздела, едно място. Всичко може да се види и пипне в шоурума.",
  all: { label: "Целият каталог", href: "/produkti" },
} as const;

export const frontTry = {
  label: "Визуализатор",
  title: ["Вижте го у дома,", "преди да решите"],
  text: "Качете снимка на стаята си и сменете пода, стената и вратата. Запазете съчетанието и го донесете в шоурума.",
  action: { label: "Отворете визуализатора", href: "/vizualizator" },
  hint: "Натиснете мостра и подът се сменя",
  steps: ["Снимайте стаята", "Изберете материалите", "Изпратете запитване за всичко"],
  /** Подовете в малката проба: истински варианти, кадрите са от същата примерна стая. */
  floors: [
    { variantId: "item-1652", image: "/img/try/hol-1652.webp" },
    { variantId: "item-194", image: "/img/try/hol-194.webp" },
    { variantId: "item-4108", image: "/img/try/hol-4108.webp" },
    { variantId: "item-4039", image: "/img/try/hol-4039.webp" },
  ],
} as const;

export const frontRooms = {
  label: "По помещение",
  title: ["Всяка стая", "иска нещо различно"],
  text: "Кажете за коя стая търсите и ще Ви покажем какво ѝ подхожда.",
  house: { label: "Разгледайте къщата в 3D", href: "/pomeshtenia" },
  helper: { label: "Помощник за избор", href: "/pomoshtnik" },
} as const;

export const frontOffers = {
  label: "Сега на по-добра цена",
  title: ["Промоции"],
  all: { label: "Всички промоции", href: "/kategorii/promotsii" },
} as const;

export const frontBrands = { label: "Марките, с които работим" } as const;

export const frontStory = {
  label: "Вдъхновение",
  title: ["Дървото", "по стените"],
  text: "Релефни панели от истинско дърво, които се редят като мозайка.",
  slug: "form-at-wood-darveni-3d-paneli-sazdadeni-da-se-dokosvat",
  image: { src: "/img/homepage/form-at-wood.webp", alt: "Дневна с релефни дървени панели на стената" },
  action: "Прочетете историята",
} as const;

export const frontVisit = {
  label: "Шоурум · София",
  title: ["Елате", "да ги видите на живо"],
  text: "Донесете размерите или снимка на стаята. Ще подредим мострите една до друга и ще изберем заедно.",
  primary: { label: "Планирайте посещение", href: "/shourum" },
  directions: "Как да стигнете",
  hoursTitle: "Работно време",
  /** Място за истинска снимка или видео от шоурума (DECISIONS.md, 2026-12-06, ред 3). Докато е null, стои кадър от каталога. */
  media: null as null | { src: string; alt: string },
  fallback: { src: "/img/sections/floors.webp", alt: "Дървен под отблизо" },
} as const;
