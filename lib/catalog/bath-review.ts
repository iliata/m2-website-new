/**
 * Опашката за преглед на Баня (панелът: Каталог → Преглед на Баня). Категориите са точно тези на стария сайт
 * (DECISIONS.md № 88), затова тук нищо не се мести само: правилата само ПРЕДЛАГАТ, а решава собственикът.
 *
 * В опашката влизат два вида продукти от „Санитарен фаянс“:
 *  - „без подкатегория“: на стария сайт са само в родителя и полето „Тип“ не сочи подкатегория;
 *  - „името сочи друго“: продуктът е в една подкатегория, най-ранната дума за изделие в името му е от друга, а
 *    думите на собствената му подкатегория не се срещат в името.
 * Решен продукт (собственикът е записал категория в панела, дори същата) излиза от опашката.
 */
import type { Category, Series } from "./types";

export interface BathReviewRules {
  parent: string;
  /** подкатегории, чиито продукти не се преглеждат по име */
  noReview?: string[];
  /** also: думи, които само задържат продукта в подкатегорията му; не водят до предложение */
  rules: { child: string; words: string[]; also?: string[] }[];
}

export interface BathReviewItem {
  id: string;
  slug: string;
  name: string;
  kind: "unplaced" | "mismatch";
  /** категорията днес */
  categoryId: string;
  /** предложението: подкатегорията, която името сочи (ако сочи някоя) */
  suggestedId?: string;
  /** думата от името, заради която е предложението */
  evidence?: string;
}

const PURPOSE = /(?:^|[\s,(+/])(?:за|с|със|към|на|до|от|под|върху|и|или|без)\s$/u;
const lower = (text: string) => text.toLocaleLowerCase("bg").replace(/\s+/g, " ");

/** Най-ранната дума за изделие в името: [подкатегория, думата]; при равенство печели по-дългата дума */
export function namedChild(name: string, rules: BathReviewRules): { child: string; word: string } | undefined {
  const text = `${lower(name)} `;
  let best: { child: string; word: string; at: number } | undefined;
  for (const rule of rules.rules) {
    for (const word of rule.words) {
      const needle = lower(word);
      for (let at = text.indexOf(needle); at >= 0; at = text.indexOf(needle, at + 1)) {
        // само в началото на дума: „биде“ не е в „бидетна“ (затова думата в правилата е с интервал), „вана“ не е в „поцинкована“
        if (at > 0 && /[\p{L}\p{N}]/u.test(text[at - 1])) continue;
        // „дръжка за вана“, „смесител за умивалник“, „мебел с умивалник“: думата след предлог казва за какво е изделието, не какво е
        if (PURPOSE.test(text.slice(0, at))) continue;
        if (!best || at < best.at || (at === best.at && needle.length > best.word.length)) best = { child: rule.child, word: needle.trim(), at };
        break;
      }
    }
  }
  return best && { child: best.child, word: best.word };
}

/** Името споменава ли някоя дума на тази подкатегория */
function mentions(name: string, rules: BathReviewRules, child: string | undefined): boolean {
  const text = `${lower(name)} `;
  const rule = rules.rules.find((item) => item.child === child);
  return !!rule && [...rule.words, ...(rule.also ?? [])].some((word) => {
    const at = text.indexOf(lower(word));
    return at === 0 || (at > 0 && !/[\p{L}\p{N}]/u.test(text[at - 1]));
  });
}

/** Опашката. decided: сериите, за които собственикът вече е записал категория в панела. */
export function bathReviewQueue(series: Series[], categories: Category[], rules: BathReviewRules, decided: ReadonlySet<string> = new Set()): BathReviewItem[] {
  const children = categories.filter((category) => category.parentId === rules.parent);
  const byName = new Map(children.map((category) => [category.name, category.id]));
  const childIds = new Set(children.map((category) => category.id));
  const skipped = new Set(children.filter((category) => rules.noReview?.includes(category.name)).map((category) => category.id));
  const items: BathReviewItem[] = [];
  for (const one of series) {
    if (decided.has(one.id)) continue;
    const unplaced = one.categoryId === rules.parent;
    if (!unplaced && (!childIds.has(one.categoryId) || skipped.has(one.categoryId))) continue;
    const named = namedChild(one.name, rules);
    const suggestedId = named ? byName.get(named.child) : undefined;
    if (unplaced) items.push({ id: one.id, slug: one.slug, name: one.name, kind: "unplaced", categoryId: one.categoryId, suggestedId, evidence: suggestedId ? named?.word : undefined });
    // името трябва да сочи друга подкатегория и да не споменава своята: „смесител за умивалник“ в „Смесители“ не е за преглед
    else if (suggestedId && suggestedId !== one.categoryId && !mentions(one.name, rules, children.find((category) => category.id === one.categoryId)?.name)) items.push({ id: one.id, slug: one.slug, name: one.name, kind: "mismatch", categoryId: one.categoryId, suggestedId, evidence: named?.word });
  }
  return items.sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name, "bg") : a.kind === "unplaced" ? -1 : 1));
}
