/**
 * Трите концепции за първия екран (DECISIONS.md, 2026-12-06, „Първият екран: втори опит“).
 * Временни маршрути /hero-a, /hero-b, /hero-c. След избора остава една, другите се махат.
 * Продуктите са истински варианти от каталога: името и цената идват от данните. Броят продукти се смята от каталога.
 */
export const conceptText = {
  label: "Шоурум в София · бул. Симеоновско шосе 120",
  /** {total} се замества с броя продукти в каталога, закръглен надолу до хиляда */
  lead: "Над {total} продукта от европейски производители. Разгледайте ги тук и елате да ги пипнете на живо.",
  primary: { label: "Разгледайте каталога", short: "Каталог", href: "/produkti" },
  secondary: { label: "Посетете шоурума", short: "Шоурум", href: "/shourum" },
  tryLink: { label: "Пробвайте в своята стая", href: "/vizualizator" },
  catsLabel: "Раздели",
  products: "продукта",
  switcher: { label: "Концепция", items: [{ id: "a", name: "А" }, { id: "b", name: "Б" }, { id: "c", name: "В" }] },
} as const;

/** Снимки на производителите за разделите (проверени: без надписи, лога и водни знаци) */
export const conceptPhotos: Record<string, { src: string; alt: string }> = {
  floors: { src: "/img/concepts/photo-loft.webp", alt: "Светло студио с дъбов под" },
  walls: { src: "/img/concepts/photo-walls.webp", alt: "Стена с релефен панел над дървен шкаф" },
  doors: { src: "/img/concepts/photo-doors.webp", alt: "Светла интериорна врата в коридор" },
  bath: { src: "/img/concepts/photo-bath.webp", alt: "Баня с бежови плочки и свободностояща вана" },
  outdoor: { src: "/img/concepts/photo-outdoor.webp", alt: "Тераса с дървен декинг и шезлонги" },
};

/** А: стаята се сглобява от истински материали */
export const conceptA = {
  title: ["Подове, стени,", "врати и баня.", "На едно място."],
  hint: "Превъртете и стаята се сглобява",
  parts: [
    { kind: "Под", variantId: "item-1652" },
    { kind: "Стена", variantId: "item-2849" },
    { kind: "Врата", variantId: "item-10029" },
  ],
} as const;

/** Б: тесте от снимки се разгръща в петте раздела */
export const conceptB = {
  title: ["Всичко за пода, стените,", "вратите и банята"],
  hint: "Превъртете и разделите се разгръщат",
} as const;

/** В: ветрило от мостри, както в шоурума */
export const conceptC = {
  title: ["Шоурум за", "подове, стени,", "врати и баня"],
  hint: "Изберете мостра. Превъртете и ветрилото се подрежда.",
  fanLabel: "Мостри на подове",
  strips: ["item-4034", "item-194", "item-4110", "item-1652", "item-4021", "item-4108", "item-75", "item-4039", "item-1661"],
  start: 3,
} as const;
