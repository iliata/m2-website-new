import type { SectionId } from "@/config/sections";

/**
 * Горната част на каталога на всеки раздел (DESIGN.md, пети кръг): свой надпис, заглавие и жив елемент.
 * Снимките в живия елемент са истинските снимки на продуктите от раздела (lib/catalog), не рисунки.
 */
export const sectionStage: Record<SectionId, { label: string; title: readonly string[]; stage: string }> = {
  floors: { label: "Подове", title: ["Подът,", "по който ходите всеки ден"], stage: "Дъски от каталога, положени една до друга" },
  walls: { label: "Стени", title: ["Стени", "с релеф и светлина"], stage: "Панели от каталога, по които минава светлина" },
  doors: { label: "Врати", title: ["Врата", "за всяка стая"], stage: "Врати от каталога, които се отварят" },
  bath: { label: "Баня", title: ["Баня", "от плочката до крана"], stage: "Плочки от каталога, наредени една по една" },
  outdoor: { label: "Навън", title: ["Навън,", "на слънце и дъжд"], stage: "Декинг от каталога под слънцето" },
  pro: { label: "За професионалисти", title: ["Инструменти", "за майстори"], stage: "Инструменти от каталога" },
};

export const stageText = {
  products: "продукта",
  all: "Всички",
  inSection: (n: string) => `${n} продукта в раздела`,
} as const;
