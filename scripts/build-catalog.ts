/**
 * Сглобява каталога „Серия → Варианти“ (Фаза 2):
 *   data/products.json + data/categories.source.json (изтеглянето)
 *   + data/category-structure.json                  (категориите на стария сайт: правила без промяна на дървото — № 88)
 *   + data/enrichment/series-facts.json              (AI от описанията — направено в Claude Code, решение 8)
 *   + data/enrichment/collections.json                (AI: серия за продукти без колекция — в Claude Code)
 *   + data/enrichment/tones.json                      (AI тон по снимката — направено в Claude Code)
 *   + data/review/photo-skip.json                    (първата снимка не става за сайта — решение 11, Фаза 3)
 *   + data/review/photo-crops.json                   (снимка на плочка с изрязан надпис — преглед r5)
 *   + data/enrichment/image-roles.json               (снимка на продукта или сцена — scripts/image-roles.ts)
 *   + data/review/answers.csv                        (одобрено/поправено от собственика, решение 10)
 *   + data/door-catalog.json                         (вратите и дръжките Barański от набора на конфигуратора, № 125:
 *                                                     scripts/door-catalog.ts; заменят продуктите от стария сайт)
 *   → data/catalog.json                              (чете се само през lib/catalog, правило 9)
 *   → data/categories.json                           (категориите на стария сайт, със страниците на подкатегориите)
 *   → data/review/bath-type-review.json              (продукти без точно съвпадение на „Тип“: остават в родителя)
 *   → data/review/door-catalog-replaced.json         (заменените продукти Barański от стария сайт и къде водят адресите им)
 *   → data/review/review.csv                         (всичко несигурно, за Excel)
 *
 *   npm run catalog
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { applyEnrichment, type SeriesFactsFile, type TonesFile } from "../lib/catalog/enrich";
import type { ImageRole } from "../lib/catalog/image-role";
import { cardImages, leadVariant } from "../lib/catalog/images";
import { productLayout } from "../lib/catalog/presentation";
import { deriveProductType } from "../lib/catalog/product-type";
import { accessoryProductType } from "../content/catalog";
import { roomsByType } from "../lib/catalog/rooms";
import { CategoryTree, categoryChain } from "../lib/catalog/routes";
import { markUnlisted, placeByType, restructureCategories, type CategoryStructure } from "../lib/catalog/category-structure";
import { assignHomeCategory, buildSeries, confirmGrouping, refreshRooms, type CollectionHint } from "../lib/catalog/group";
import { applyAnswers, parseAnswersCsv, reviewRows, toCsv } from "../lib/catalog/review";
import type { Category, Product, Series } from "../lib/catalog/types";
import { normalizeDoorName } from "../lib/doors/catalog-match";
import type { DoorCatalogEntry } from "../lib/doors/catalog-products";

const ROOT = path.resolve(import.meta.dirname, "..");
const read = <T>(rel: string, fallback: T): T => {
  const f = path.join(ROOT, rel);
  return existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as T) : fallback;
};

const products = read<Product[]>("data/products.json", []);
const sourceCategories = read<Category[]>("data/categories.source.json", []);
const structure = read<CategoryStructure | null>("data/category-structure.json", null);
const facts = read<SeriesFactsFile>("data/enrichment/series-facts.json", {});
const tones = read<TonesFile>("data/enrichment/tones.json", {});
/** Изчистени имена на цветовете (само думи от оригиналното име — проверено при `npm run ai -- merge`) */
const colorNames = read<Record<string, string>>("data/enrichment/color-names.json", {});

/** Серия за продукти без колекция — предложена от AI в Claude Code; приема се само с думи от името (group.ts) */
const collectionHints = read<Record<string, CollectionHint>>("data/enrichment/collections.json", {});

// категориите на стария сайт (№ 88): продуктите, изброени само в „Санитарен фаянс“, отиват в подкатегорията по
// полето „Тип“ от стария сайт; дървото не се сменя
const placement = structure ? placeByType(products, sourceCategories, structure) : null;
// архивираните (data/archived.json, scripts/prices-refresh.ts --archive-missing): вече ги няма на стария сайт; остават в
// данните, но не влизат в каталога
const archived = read<{ id: string; name: string; reason: string }[]>("data/archived.json", []);
const archivedIds = new Set(archived.map((entry) => entry.id));
const built = buildSeries(products.filter((product) => !archivedIds.has(product.id)), sourceCategories, collectionHints);
const excluded = [...built.excluded, ...archived.filter((entry) => products.some((product) => product.id === entry.id) && !built.excluded.some((x) => x.id === entry.id)).map((entry) => ({ id: entry.id, name: entry.name, reason: `архивиран: ${entry.reason}` }))];
if (structure) markUnlisted(built.series, structure);
assignHomeCategory(built.series, sourceCategories);

const categories = structure ? restructureCategories(sourceCategories, structure) : sourceCategories;
const series = built.series;

/*
 * Вратите Barański идват от набора на конфигуратора, не от стария сайт (решение № 125). Продуктите Barański от
 * стария сайт се махат от каталога: вратите (по една на колекция) се заменят от генерираните серии със същия
 * адрес, а касите и плъзгащите системи остават само в конфигуратора. Другите производители не се пипат.
 * Категориите са тези на стария сайт: колекцията отива в своята подкатегория („Sofia“, „Grand Premium“).
 */
const doorCatalog = read<{ dataset: string; entries: DoorCatalogEntry[] } | null>("data/door-catalog.json", null);
const doorReplaced: { id: string; slug: string; name: string; kind: "door" | "accessory"; line: string | null; to: string | null }[] = [];
if (doorCatalog) {
  const isBaranski = (s: Series) => s.sectionId === "doors" && /baranski/i.test(`${s.brand ?? ""} ${s.name} ${s.variants.map((v) => v.name).join(" ")}`);
  const bySlug = (slug: string) => categories.find((c) => c.slug === slug && !c.parentId);
  const generated: Series[] = [];
  for (const e of doorCatalog.entries) {
    const root = bySlug(e.place.root);
    if (!root) throw new Error(`door-catalog.json: няма категория ${e.place.root}`);
    const names = new Set((e.place.child ?? []).map(normalizeDoorName));
    const child = categories.find((c) => c.parentId === root.id && names.has(normalizeDoorName(c.name)));
    generated.push({ ...e.series, categoryId: (child ?? root).id });
  }
  const newBySlug = new Map(generated.map((s) => [s.slug, s]));
  for (let i = series.length - 1; i >= 0; i--) {
    const s = series[i];
    if (!isBaranski(s)) continue;
    const door = !!s.brand;
    // колекцията остава в категорията, в която е на стария сайт (правило № 88), каквото и да е името ѝ в портала
    const same = newBySlug.get(s.slug);
    if (same) same.categoryId = s.categoryId;
    const line = /premium/i.test(`${s.brand ?? ""} ${s.name}`) ? "Premium" : /optimo/i.test(`${s.brand ?? ""} ${s.name}`) ? "Optimo" : null;
    // същата колекция → новата ѝ страница; каса или система → вратите Barański от същата линия (в redirects.ts)
    const match = door ? (newBySlug.get(s.slug) ?? generated.find((g) => g.brand === s.brand && normalizeDoorName(g.collection ?? "") === normalizeDoorName(s.collection ?? ""))) : undefined;
    for (const v of s.variants) doorReplaced.push({ id: v.id, slug: s.slug, name: s.name, kind: door ? "door" : "accessory", line, to: match?.slug ?? null });
    series.splice(i, 1);
  }
  series.push(...generated);
  doorReplaced.reverse();
}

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

// ролята на всяка снимка (продукт / сцена), по реда на снимките; неизмерените остават „unknown“
const imageRoles = read<Record<string, ImageRole>>("data/enrichment/image-roles.json", {});
for (const s of series)
  for (const v of s.variants) {
    if (v.images.length) v.imageRoles = v.images.map((url) => imageRoles[imageName(url).replace(/\.\w+$/u, "")] ?? "unknown");
    else delete v.imageRoles;
  }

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

// видът на продукта за човек („Декинг“, „Интериорна врата“): от категорията, content/catalog.ts → productTypes
const tree = new CategoryTree(categories);
for (const s of series) {
  const chain: Category[] = [];
  for (let c = tree.get(s.categoryId); c; c = c.parentId ? tree.get(c.parentId) : undefined) chain.push(c);
  // аксесоарите към облицовките са в „Панели“ на стария сайт, но не са панели (решение № 88)
  s.productType = s.unlisted === "accessory" ? accessoryProductType : deriveProductType(s, chain, (id) => tree.children(id));
}

const rows = reviewRows(series);
mkdirSync(path.join(ROOT, "data/review"), { recursive: true });
writeFileSync(path.join(ROOT, "data/review/review.csv"), toCsv(rows));

writeFileSync(path.join(ROOT, "data/categories.json"), JSON.stringify(categories, null, 2) + "\n");
if (doorCatalog) {
  writeFileSync(path.join(ROOT, "data/review/door-catalog-replaced.json"), JSON.stringify({ note: "Продуктите Barański от стария сайт, заменени от набора на конфигуратора (решение № 125). „to“ е адресът (slug) на новата серия на колекцията; без него старият адрес води към вратите Barański от същата линия.", dataset: doorCatalog.dataset, items: doorReplaced }, null, 1) + "\n");
  console.log("Barański от набора:", doorCatalog.entries.length, "серии; заменени продукти от стария сайт:", doorReplaced.length);
}
if (placement) {
  writeFileSync(
    path.join(ROOT, "data/review/bath-type-review.json"),
    JSON.stringify({ note: "Продуктите, изброени на стария сайт само в родителската категория, отиват в подкатегорията със същото име като полето „Тип“. Тези нямат точно съвпадение и остават в родителя, както на стария сайт. data/category-structure.json, DECISIONS.md № 88", moved: placement.moved, review: placement.review }, null, 1) + "\n",
  );
  console.log("По „Тип“: преместени", Object.values(placement.moved).reduce((a, b) => a + b, 0), "остават в родителя", placement.review.length);
}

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
// с какво води картата на серията: снимка на продукта, сцена/неясна снимка с вида върху нея, или без снимка
const cardLead: Record<string, Record<string, number>> = {};
for (const s of series) {
  const layout = productLayout(s, tree);
  const variant = leadVariant(s.variants, layout);
  const lead = variant ? cardImages(variant, layout).lead : "none";
  ((cardLead[s.sectionId] ??= {})[lead] = (cardLead[s.sectionId][lead] ?? 0) + 1);
}
const productTypes: Record<string, number> = {};
for (const s of series) productTypes[s.productType ?? "?"] = (productTypes[s.productType ?? "?"] ?? 0) + 1;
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
  cardLead,
  productTypes,
};
writeFileSync(path.join(ROOT, "data/catalog-report.json"), JSON.stringify(stats, null, 2) + "\n");
// „Разпродажба“ на стария сайт (cat-284): само id-тата, за да не влиза data/products.json в сборката (lib/catalog/retail.ts)
writeFileSync(path.join(ROOT, "data/clearance.json"), JSON.stringify(products.filter((product) => product.listedIn?.includes("cat-284")).map((product) => product.id)) + "\n");
console.log(JSON.stringify(stats, null, 2));
