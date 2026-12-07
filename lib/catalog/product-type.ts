/**
 * Вид на продукта за човек („Декинг“, „Ламинат“, „Интериорна врата“): стои на всяка карта и на продуктовата
 * страница. В данните от стария сайт няма такова поле, затова се извежда от категорията (в единствено число,
 * content/catalog.ts → productTypes) при сглобяването на каталога и се записва в Series.productType.
 * Източник, който го знае (Gensoft), го подава направо в същото поле. Чисти функции.
 */
import { getSection } from "@/config/sections";
import { productTypes } from "@/content/catalog";
import { materialLabels } from "@/content/characteristics";
import type { Category, Series } from "./types";

type TypeTable = typeof productTypes;

/** „Rezzo (с и без фалц)“ → „Rezzo“ */
const clean = (name: string) => name.replace(/\s*\([^)]*\)/gu, "").replace(/\s+/gu, " ").trim();
/** Име на вид на български („Стенни панели“, „PVC ролки“), а не име на колекция на латиница („Venus VERA“, „LUX“) */
const looksLikeType = (name: string) => /^(?:[A-Z0-9]{2,4}\s+)?\p{Script=Cyrillic}{3,}/u.test(name) && !/\d{4}/u.test(name);
const labelOf = (entry: TypeTable[string] | undefined) => (entry && typeof entry === "object" ? entry.label : entry);
const namesOf = (entry: TypeTable[string] | undefined) => (entry && typeof entry === "object" ? entry.inName : []);

/**
 * Къде в името е думата (от началото на дума, без значение главни/малки): „смесител“ хваща и „смесители“.
 * „… за вана“, „… за умивалник“ казва за какво е продуктът, а не какъв е → не се брои.
 */
function positionIn(name: string, word: string) {
  const escaped = word.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, (sign) => `[${sign === "]" || sign === "^" || sign.charCodeAt(0) === 92 ? "." : sign}]`);
  const start = String.raw`(?<![\p{L}\p{N}])(?<!(?<![\p{L}\p{N}])(?:за|към|със|с|на|от)\s+)`;
  return name.toLowerCase().search(new RegExp(start + escaped, "u"));
}

/**
 * chain: категорията на серията и родителите ѝ, от най-близката нагоре; children: подкатегориите на дадена категория.
 * 1. най-близката категория с вид в таблицата или с българско име;
 * 2. ако името на продукта казва по-точен вид (от `inName` или вид на подкатегория), той печели;
 * 3. без категория: материалът от характеристиките, накрая името на раздела.
 */
export function deriveProductType(
  series: Pick<Series, "name" | "sectionId" | "characteristics">,
  chain: Category[],
  children: (id: string) => Category[] = () => [],
  table: TypeTable = productTypes,
): string {
  for (const category of chain) {
    const known = Object.hasOwn(table, category.slug);
    const entry = known ? table[category.slug] : undefined;
    const label = known ? labelOf(entry) : looksLikeType(clean(category.name)) ? clean(category.name) : null;
    if (!label) continue;
    const finer = [
      ...namesOf(entry),
      ...children(category.id).flatMap((child) => {
        const sub = Object.hasOwn(table, child.slug) ? table[child.slug] : undefined;
        return namesOf(sub).length ? namesOf(sub) : [labelOf(sub)];
      }),
    ]
      .filter((word): word is string => !!word)
      .map((word) => ({ word, at: positionIn(series.name, word) }))
      .filter(({ at }) => at >= 0)
      .sort((a, b) => a.at - b.at || b.word.length - a.word.length)[0];
    return finer?.word ?? label;
  }
  const material = series.characteristics.material;
  return material?.confident ? materialLabels[material.value] : getSection(series.sectionId).label;
}

/** Видът за показване: от данните; за серия без него (стар файл, нов източник без полето) — материалът или разделът */
export function productTypeOf(series: Pick<Series, "name" | "sectionId" | "characteristics" | "productType">): string {
  return series.productType?.trim() || deriveProductType(series, []);
}
