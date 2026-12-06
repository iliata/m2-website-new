/**
 * Сглобява каталога „Серия → Варианти“ (Фаза 2):
 *   data/products.json + data/categories.json        (изтеглянето)
 *   + data/enrichment/series-facts.json              (AI от описанията — направено в Claude Code, решение 8)
 *   + data/enrichment/collections.json                (AI: серия за продукти без колекция — в Claude Code)
 *   + data/enrichment/tones.json                      (AI тон по снимката — направено в Claude Code)
 *   + data/review/photo-skip.json                    (първата снимка не става за сайта — решение 11, Фаза 3)
 *   + data/review/photo-crops.json                   (снимка на плочка с изрязан надпис — преглед r5)
 *   + data/review/answers.csv                        (одобрено/поправено от собственика, решение 10)
 *   → data/catalog.json                              (чете се само през lib/catalog, правило 9)
 *   → data/review/review.csv                         (всичко несигурно, за Excel)
 *
 *   npm run catalog
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { applyEnrichment, type SeriesFactsFile, type TonesFile } from "../lib/catalog/enrich";
import { roomsByType } from "../lib/catalog/rooms";
import { CategoryTree, categoryChain } from "../lib/catalog/routes";
import { assignHomeCategory, buildSeries, confirmGrouping, refreshRooms, type CollectionHint } from "../lib/catalog/group";
import { applyAnswers, parseAnswersCsv, reviewRows, toCsv } from "../lib/catalog/review";
import type { Category, Product } from "../lib/catalog/types";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = <T>(rel: string, fallback: T): T => {
  const f = path.join(ROOT, rel);
  return existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as T) : fallback;
};

const products = read<Product[]>("data/products.json", []);
const categories = read<Category[]>("data/categories.json", []);
const facts = read<SeriesFactsFile>("data/enrichment/series-facts.json", {});
const tones = read<TonesFile>("data/enrichment/tones.json", {});
/** Изчистени имена на цветовете (само думи от оригиналното име — проверено при `npm run ai -- merge`) */
const colorNames = read<Record<string, string>>("data/enrichment/color-names.json", {});

/** Серия за продукти без колекция — предложена от AI в Claude Code; приема се само с думи от името (group.ts) */
const collectionHints = read<Record<string, CollectionHint>>("data/enrichment/collections.json", {});

const { series, excluded } = buildSeries(products, categories, collectionHints);
assignHomeCategory(series, categories);

// първата снимка с надписи/чертеж → следващата (решение 11, Фаза 3); при една снимка — без снимка
const photoSkip = read<Record<string, string>>("data/review/photo-skip.json", {});
// ключ „item-…“ = първата снимка на варианта; ключ „<файл>.webp“ = точно тази снимка, където и да е
const imageName = (url: string) => url.slice(url.lastIndexOf("/") + 1);
for (const s of series)
  for (const v of s.variants) {
    if (photoSkip[v.id]) v.images = v.images.slice(1);
    v.images = v.images.filter((url) => !photoSkip[imageName(url)]);
  }

// снимките на плочките с изрязан надпис и кръгчета (преглед r5): оригиналният адрес → копието в public/img/crops/;
// без реда във photo-crops.json се връща оригиналът
const photoCrops = read<{ crops?: Record<string, { file: string }> }>("data/review/photo-crops.json", {}).crops ?? {};
for (const s of series) for (const v of s.variants) v.images = v.images.map((url) => photoCrops[url]?.file ?? url);

const unknownOk = confirmGrouping(series, read<Record<string, string>>("data/enrichment/grouping-ok.json", {}));
if (unknownOk.length) console.warn("grouping-ok.json: няма такива серии:", unknownOk.join(", "));
applyEnrichment(series, facts, tones);
// без варианти с добавен различаващ код („… · S2“): там краткото име от AI би ги направило пак еднакви
for (const s of series) for (const v of s.variants) if (colorNames[v.id] && !v.colorName?.includes(" · ")) v.colorName = colorNames[v.id];

const answersFile = path.join(ROOT, "data/review/answers.csv");
const answers = existsSync(answersFile) ? parseAnswersCsv(readFileSync(answersFile, "utf8")) : [];
const applied = applyAnswers(series, answers);
refreshRooms(series);
// стаите по вида на продукта (Фаза 5): след отбелязаните, за страниците на стаите, филтъра и помощника
{
  const chain = categoryChain(new CategoryTree(categories));
  for (const s of series) {
    const byType = roomsByType(s, chain(s));
    if (byType) s.roomsByType = byType;
    else delete s.roomsByType;
  }
}

const rows = reviewRows(series);
mkdirSync(path.join(ROOT, "data/review"), { recursive: true });
writeFileSync(path.join(ROOT, "data/review/review.csv"), toCsv(rows));

writeFileSync(
  path.join(ROOT, "data/catalog.json"),
  JSON.stringify({ builtAt: new Date().toISOString(), series, excluded }, null, 1) + "\n",
);

/* ───────── отчет ───────── */
const bySection: Record<string, { series: number; variants: number }> = {};
for (const s of series) {
  const e = (bySection[s.sectionId] ??= { series: 0, variants: 0 });
  e.series++;
  e.variants += s.variants.length;
}
const variants = series.reduce((a, s) => a + s.variants.length, 0);
const stats = {
  products: products.length,
  series: series.length,
  variants,
  excluded: excluded.length,
  bySection,
  groupingToReview: series.filter((s) => !s.groupingConfident).length,
  reviewRows: rows.length,
  answersApplied: applied,
  withTone: series.flatMap((s) => s.variants).filter((v) => v.tone).length,
  seriesWithFacts: Object.keys(facts).length,
  priceOnRequest: series.flatMap((s) => s.variants).filter((v) => !v.price).length,
  promo: series.flatMap((s) => s.variants).filter((v) => v.isPromo).length,
};
writeFileSync(path.join(ROOT, "data/catalog-report.json"), JSON.stringify(stats, null, 2) + "\n");
console.log(JSON.stringify(stats, null, 2));
