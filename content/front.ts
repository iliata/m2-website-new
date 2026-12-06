/**
 * Текстовете и подредбата на началната страница (DECISIONS.md, 2026-12-06, редове 5–7).
 * Ред на разказа: чувство → материали → „Пробвайте в своята стая“ → помощ по помещение → доказателства → шоурум.
 * Продуктите в първия екран са истински варианти от каталога: името и цената идват от данните, тук е само кой.
 */

/**
 * Първият екран: текстът и разделите се виждат веднага, до тях е ветрило от истински мостри (DECISIONS, редове 21–22).
 * Броят продукти идва от каталога: {total} е общият брой, закръглен надолу до хиляда.
 */
export const frontHero = {
  label: "Шоурум в София · бул. Симеоновско шосе 120",
  title: ["Шоурум за", "подове, стени,", "врати и баня"],
  lead: "Над {total} продукта от европейски производители. Разгледайте ги тук и елате да ги пипнете на живо.",
  primary: { label: "Разгледайте каталога", short: "Каталог", href: "/produkti" },
  secondary: { label: "Посетете шоурума", short: "Шоурум", href: "/shourum" },
  tryLink: { label: "Пробвайте в своята стая", href: "/vizualizator" },
  catsLabel: "Раздели",
  hint: "Посочете мостра. Превъртете и ветрилото се подрежда.",
  fanLabel: "Мостри от шоурума",
  /**
   * Мострите във ветрилото: истински варианти от каталога, от различни раздели.
   * Снимките са в public/img/hero/fan/<variantId>.webp (изрязани от снимката на продукта, проверени за надписи).
   */
  strips: [
    { kind: "Плочки", variantId: "item-3991" },
    { kind: "Под", variantId: "item-194" },
    { kind: "Стенен панел", variantId: "item-2849" },
    { kind: "Под", variantId: "item-1652" },
    { kind: "Врата", variantId: "item-10023" },
    { kind: "Плочки за баня", variantId: "item-3998" },
    { kind: "Стенен панел", variantId: "item-2851" },
    { kind: "Плочки", variantId: "item-3994" },
    { kind: "Под", variantId: "item-1661" },
  ],
  start: 3,
  /** Готова снимка на ветрилото за телефон. След промяна на мострите или на вида: `node scripts/hero-fan-shot.mjs`. */
  shot: { src: "/img/hero/fan-mobile.webp", width: 1050, height: 738 },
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
  label: "Разделите",
  title: ["От пода", "до последния детайл"],
  text: "Пет раздела, едно място. Всичко може да се види и пипне в шоурума.",
  all: { label: "Целият каталог", href: "/produkti" },
  products: "продукта",
  /** Снимки на производителите от продукти в каталога (проверени: без надписи, лога и водни знаци) */
  photos: {
    floors: { src: "/img/sections/photo-floors.webp", alt: "Светло студио с дъбов под" },
    walls: { src: "/img/sections/photo-walls.webp", alt: "Стена с релефен панел над дървен шкаф" },
    doors: { src: "/img/sections/photo-doors.webp", alt: "Бяла врата с изглед към градина" },
    bath: { src: "/img/sections/photo-bath.webp", alt: "Баня с бежови плочки и свободностояща вана" },
    outdoor: { src: "/img/sections/photo-outdoor.webp", alt: "Тераса с дървен декинг и шезлонги" },
  } as Record<string, { src: string; alt: string }>,
} as const;

export const frontTry = {
  label: "Визуализатор",
  title: ["Вижте го у дома,", "преди да решите"],
  text: "Качете снимка на стаята си и сменете пода, стената и вратата. Запазете съчетанието и го донесете в шоурума.",
  action: { label: "Отворете визуализатора", href: "/vizualizator" },
  hint: "Натиснете мостра и подът се сменя",
  alt: "Светъл хол с дървен под, диван, кресло и растение",
  steps: ["Снимайте стаята", "Изберете материалите", "Изпратете запитване за всичко"],
  /** Подовете в малката проба: истински варианти, кадрите са от същата примерна стая. */
  floors: [
    { variantId: "item-1652", image: "/img/try/hol-1652.webp" },
    { variantId: "item-194", image: "/img/try/hol-194.webp", swatch: "/img/hero/fan/item-194.webp" },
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
  /** Снимки на производителите (проверени за надписи и лога); рисуваните стаи остават само в 3D къщата. */
  photos: {
    spalnya: { src: "/img/rooms/spalnya.webp", alt: "Плъзгаща се врата към спалня" },
    banya: { src: "/img/rooms/banya.webp", alt: "Баня със свободностояща вана и големи плочи" },
    kabinet: { src: "/img/rooms/kabinet.webp", alt: "Работен кът с релефно пано на стената" },
    hol: { src: "/img/rooms/hol.webp", alt: "Светъл хол с паркет на рибена кост" },
    kuhnya: { src: "/img/rooms/kuhnya.webp", alt: "Кухня с остров и под с вид на дърво" },
    koridor: { src: "/img/rooms/koridor.webp", alt: "Коридор със стенни панели и входна врата" },
    terasa: { src: "/img/rooms/terasa.webp", alt: "Тераса с декинг до басейн" },
  },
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
