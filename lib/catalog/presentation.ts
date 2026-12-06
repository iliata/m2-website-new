import type { CategoryTree } from "./routes";
import type { Series, Variant } from "./types";

// image: надписът под голямата снимка. Празен там, където първата снимка може да е и мостра, и стая/тераса
// (настилки, плочки, панели): надписът трябва да отговаря на снимката, затова там стои само размерът.
export const productLayouts = {
  doors: { title: "Врати", image: "Изглед на вратата", options: "Покритие и цвят", facts: "Крило, каса и монтаж", priority: /размер|височ|широч|каса|покрит|пълнеж|отвар/iu },
  boards: { title: "Настилки", image: "", options: "Декори и тонове", facts: "Размер и употреба", priority: /размер|дебел|материал|влага|подово|издръж/iu },
  tiles: { title: "Плочки", image: "", options: "Повърхности и цветове", facts: "Формат, повърхност и полагане", priority: /размер|формат|покрит|повърх|дебел|материал|ректиф/iu },
  panels: { title: "Стенни панели", image: "", options: "Покрития на панелите", facts: "Размер, релеф и монтаж", priority: /размер|дебел|релеф|материал|монтаж|дълж/iu },
  gallery: { title: "Санитария и мебели", image: "Изглед на продукта", options: "Цвят и финиш", facts: "Размери и монтаж", priority: /размер|широч|височ|дълбоч|дълж|диамет|монтаж|материал|покрит/iu },
  details: { title: "Довършителни детайли", image: "Изглед на детайла", options: "Размери и покрития", facts: "Профил, размер и приложение", priority: /размер|широч|височ|дълж|профил|материал|монтаж|прилож/iu },
} as const;

export type ProductLayout = keyof typeof productLayouts;

// Hand-checked landscape photos where the full door fits inside a portrait crop.
const doorPhotoPositions: Record<string, string> = {
  "20250824-89a5606deedc7beb0e428fa36-or.webp": "25%",
  "20250824-51672653a739ad1fff5a79a28-or.webp": "87%",
  "20250824-10d3160eea47e46f25f05cb44-or.webp": "5%",
  "20251014-b291801a0f78a9b06c4c42f85-or.webp": "92%",
  "20250824-91aa45ecdf382c39137bac8dc-or.webp": "55%",
  "20250824-a917d191078baa173bbc598ec-or.webp": "11%",
  "20251103-160b8e08b314a7940ddd438a7-or.webp": "73%",
  "20250824-13d15eddfe1b711d4d58bee6d-or.webp": "18%",
  "20250824-60005fe8156d38a86107b1d67-or.webp": "98%",
  "20250824-8937558212adff6f294bcbf6e-or.webp": "30%",
};

export function doorPortrait(layout: ProductLayout, image?: string) {
  const file = image?.split("/").at(-1);
  return layout === "doors" && file ? doorPhotoPositions[file] : undefined;
}

export function productLayout(series: Series, tree: CategoryTree): ProductLayout {
  const root = tree.root(series.categoryId)?.id;
  if (root === "cat-70") return "doors";
  if (root === "cat-106") return "tiles";
  if (series.sectionId === "walls") return "panels";
  if (series.sectionId === "bath") return "gallery";
  if (series.sectionId === "outdoor" || (series.sectionId === "floors" && !["cat-333", "cat-334", "cat-402"].includes(root ?? ""))) return "boards";
  return "details";
}

export function presentationFacts(layout: ProductLayout, series: Series, variant: Variant) {
  const format = presentationFormat(layout, variant) ?? (layout === "gallery" ? sizeInName(series.name) : undefined);
  const measurements = Object.entries(series.attributes)
    .filter(([name, value]) => productLayouts[layout].priority.test(name) && value.trim() && value.length <= 95)
    .map(([name, value]) => [name, humanMeasure(value)] as [string, string]);
  if (format && !measurements.some(([name, value]) => name === "Размер" || value === format)) measurements.unshift(["Размер", format]);
  return measurements.slice(0, 3);
}

const sizeInName = (name: string) => /\d+(?:[.,]\d+)?(?:\s*[xх×]\s*\d+(?:[.,]\d+)?){0,2}\s*(?:см|мм|cm|mm)(?!\p{L})/iu.exec(name)?.[0];

export function presentationFormat(layout: ProductLayout, variant: Variant) {
  return layout === "gallery" ? sizeInName(variant.name) : variant.formatLabel;
}

/**
 * Кодът, който посетителят вижда. Всички кодове в данните днес са вътрешни номера (номерът на стария сайт
 * или 19-цифрен номер от склада): те не помагат на човек и се показват само на нас (в писмото за запитване).
 * Кратък код с букви (истински модел, напр. „A5B1350CN0“) остава.
 */
export function shownCode(code?: string) {
  const clean = code?.trim();
  return clean && !/^\d+$/.test(clean) ? clean : undefined;
}

/**
 * Продава ли се на квадратен метър (тогава формата пита за квадратурата). Решава цената от данните;
 * без цена — видът на продукта: настилки, плочки и стенни облицовки се смятат на м², вратите, санитарията
 * и детайлите (первази, лайсни) — не.
 */
export function soldByArea(series: Series, layout: ProductLayout) {
  const units = series.variants.map((variant) => variant.price?.unit).filter(Boolean);
  if (units.length) return units.includes("м²");
  return layout === "boards" || layout === "tiles" || layout === "panels";
}

/** „2043mm, 1983mm“ → „2043 мм, 1983 мм“; „9.4 mm“ → „9,4 мм“ (само мерната единица, числата не се пипат) */
export function humanMeasure(value: string) {
  return value.replace(/(\d+)(?:[.,](\d+))?\s*(mm|cm|мм|см)(?![\p{L}])/giu, (_, whole: string, part: string | undefined, unit: string) =>
    `${whole}${part ? `,${part}` : ""} ${/^(mm|мм)$/i.test(unit) ? "мм" : "см"}`);
}
