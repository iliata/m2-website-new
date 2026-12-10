/**
 * Подредбата на категориите над данните от стария сайт (решения 64–70): банята в свои категории, аксесоарите
 * за облицовки и външната облицовка. Правилата са в `data/category-structure.json` и се прилагат при
 * `npm run catalog` (scripts/build-catalog.ts), преди вида на продукта и стаите. Чисти функции.
 *
 * Банята: серия без своя категория получава категория само по доказателство от данните, по ред:
 *  1. огледало (думата „огледал…“ в името, без шкафовете и комплектите с огледало);
 *  2. комплект с тоалетна → „Тоалетни чинии“;
 *  3. първата дума за вид в името („Grohe Essence смесител за вана“ → смесител);
 *  4. полето „Тип“ от стария сайт;
 *  5. нищо от горните → остава в „Санитарен фаянс“ и влиза в списъка за преглед.
 * Името и „Тип“ понякога се разминават: решава името, а разминаването се записва за преглед.
 */
import type { Category, Series } from "./types";

export interface CategoryStructure {
  promote: string[];
  rename: Record<string, string>;
  add: Category[];
  order: string[];
  subcategoryPages: string[];
  /** старият адрес на категория без продукти → новата страница */
  emptyCategoryTarget: Record<string, string>;
  moveCategory: Record<string, string>;
  moveSeries: Record<string, string>;
  mergeSeries: Record<string, string>;
  bath: {
    sources: string[];
    fallback: string;
    mirror: { to: string; from: string[]; words: string; unless: string };
    /** комплекти с тоалетна (структура, седалка, бутон): в своя подкатегория, за да не изместват единичните тоалетни */
    kitToilet: { to: string; from: string[]; kit: string; words: string; unless?: string };
    words: [string, string][];
    oldType: Record<string, string>;
  };
}

/** Думата е цяла: без буква преди и след нея (кирилица и латиница) */
const wordRx = (words: string) => new RegExp(`(?<![а-яa-z])(?:${words})(?![а-я])`, "iu");

/** Категориите след подредбата. Идемпотентна: може да се пуска многократно. */
export function restructureCategories(categories: Category[], rules: CategoryStructure): Category[] {
  const out = categories.map((c) => ({ ...c }));
  const byId = new Map(out.map((c) => [c.id, c]));
  for (const id of rules.promote) {
    const c = byId.get(id);
    if (c) c.parentId = null;
  }
  for (const [id, name] of Object.entries(rules.rename)) {
    const c = byId.get(id);
    if (c) c.name = name;
  }
  for (const add of rules.add) {
    if (!byId.has(add.id)) {
      const c = { ...add };
      out.push(c);
      byId.set(c.id, c);
    }
  }
  for (const id of rules.subcategoryPages) {
    const c = byId.get(id);
    if (c) c.childPages = true;
  }
  rules.order.forEach((id, i) => {
    const c = byId.get(id);
    if (c) c.order = i;
  });
  return out;
}

export interface BathPlacement {
  /** серия → новата категория и защо */
  moved: { slug: string; name: string; from: string; to: string; by: "mirror" | "kit" | "name" | "oldType" }[];
  /** без доказателство: остават в `fallback` */
  review: { slug: string; name: string; from: string; oldType?: string }[];
  /** името и „Тип“ от стария сайт сочат различни категории; решава името */
  conflicts: { slug: string; name: string; byName: string; byOldType: string }[];
}

/** Категорията по първата дума за вид в името; undefined без такава дума */
export function categoryByName(name: string, words: [string, string][]): string | undefined {
  const plain = name.replace(/^промо(?:\s+комплект)?\s*/iu, "");
  let best: { at: number; to: string } | undefined;
  for (const [to, w] of words) {
    const m = wordRx(w).exec(plain);
    if (m && (!best || m.index < best.at)) best = { at: m.index, to };
  }
  return best?.to;
}

/** Мести сериите (на място) и връща отчета. `categories` — след подредбата: от тях е разделът на преместената серия. */
export function placeSeries(series: Series[], rules: CategoryStructure, categories: Category[]): BathPlacement {
  const sectionOf = new Map(categories.map((c) => [c.id, c.sectionId]));
  const b = rules.bath;
  const report: BathPlacement = { moved: [], review: [], conflicts: [] };
  const mirror = wordRx(b.mirror.words), notMirror = wordRx(b.mirror.unless);
  const kit = wordRx(b.kitToilet.kit), kitToilet = wordRx(b.kitToilet.words);
  const notKit = b.kitToilet.unless ? wordRx(b.kitToilet.unless) : null;
  for (const s of series) {
    const from = s.categoryId;
    if (rules.moveCategory[from]) s.categoryId = rules.moveCategory[from];
    if (rules.moveSeries[s.slug]) s.categoryId = rules.moveSeries[s.slug];
    if (s.categoryId !== from) s.sectionId = sectionOf.get(s.categoryId) ?? s.sectionId;
    if (s.sectionId !== "bath") continue;
    if (b.mirror.from.includes(from) && mirror.test(s.name) && !notMirror.test(s.name)) {
      s.categoryId = b.mirror.to;
      report.moved.push({ slug: s.slug, name: s.name, from, to: s.categoryId, by: "mirror" });
      continue;
    }
    if (b.kitToilet.from.includes(from) && kit.test(s.name) && kitToilet.test(s.name) && !notKit?.test(s.name)) {
      s.categoryId = b.kitToilet.to;
      report.moved.push({ slug: s.slug, name: s.name, from, to: s.categoryId, by: "kit" });
      continue;
    }
    if (!b.sources.includes(from)) continue;
    const oldType = typeof s.attributes?.["Тип"] === "string" ? (s.attributes["Тип"] as string) : undefined;
    const byOld = oldType ? b.oldType[oldType] : undefined;
    const byName = categoryByName(s.name, b.words);
    if (byName && byOld && byName !== byOld) report.conflicts.push({ slug: s.slug, name: s.name, byName, byOldType: byOld });
    const to = byName ?? byOld;
    if (to) {
      s.categoryId = to;
      report.moved.push({ slug: s.slug, name: s.name, from, to, by: byName ? "name" : "oldType" });
    } else {
      s.categoryId = b.fallback;
      report.review.push({ slug: s.slug, name: s.name, from, oldType });
    }
  }
  return report;
}

/** Слива повторените серии (вариантите отиват в запазената). Връща сериите без слетите. */
export function mergeSeries(series: Series[], rules: CategoryStructure): Series[] {
  const bySlug = new Map(series.map((s) => [s.slug, s]));
  const gone = new Set<string>();
  for (const [from, into] of Object.entries(rules.mergeSeries)) {
    const a = bySlug.get(from), b = bySlug.get(into);
    if (!a || !b || a === b) continue;
    const have = new Set(b.variants.map((v) => v.id));
    for (const v of a.variants) if (!have.has(v.id)) b.variants.push(v);
    if (a.priceFrom && (!b.priceFrom || a.priceFrom.amount < b.priceFrom.amount)) b.priceFrom = a.priceFrom;
    gone.add(from);
  }
  return gone.size ? series.filter((s) => !gone.has(s.slug)) : series;
}
