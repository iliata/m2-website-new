/**
 * Всички различни снимки от m2-bg.com, които сайтът показва (docs/IMAGES.md, Фаза 1 на огледалото).
 * Източници: каталогът (data/catalog.json; без вратите и дръжките Barański — те идват само от портала),
 * категориите, страниците и блогът. Визуалните инструменти ползват снимките от каталога (текстурите им са в public/).
 * Изход: <out>/urls.json — [{ url, uses: [{ kind, id, sectionId?, categoryId?, brand? }] }]. Нищо не тегли.
 *   node scripts/images/collect-urls.mjs [out-папка]   (по подразбиране D:/dev-cache/image-mirror)
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const OUT = process.argv[2] || "D:/dev-cache/image-mirror";
const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const RE = /https?:\/\/(?:www\.)?m2-bg\.com\/img\/[^"'\\\s)<>]+/g;
const IMAGE = /\.(webp|jpe?g|png|gif|avif)$/i;
export const isBaranski = (series) => /baranski|barański/i.test(`${series.brand ?? ""} ${series.name ?? ""}`);

/** https, без www — една снимка = един адрес */
export function normalize(url) {
  const u = new URL(url);
  u.protocol = "https:";
  u.hostname = "m2-bg.com";
  return u.href;
}

const map = new Map();
const add = (raw, use) => {
  const url = normalize(raw);
  if (!IMAGE.test(new URL(url).pathname)) return;
  const entry = map.get(url) ?? { url, uses: [] };
  entry.uses.push(use);
  map.set(url, entry);
};
const scan = (value, use) => {
  for (const match of JSON.stringify(value).matchAll(RE)) add(match[0], use);
};

const catalog = read("data/catalog.json");
let skippedBaranski = new Set();
for (const series of catalog.series) {
  const use = { kind: "catalog", id: series.id, sectionId: series.sectionId, categoryId: series.categoryId, brand: series.brand };
  if (isBaranski(series)) {
    for (const match of JSON.stringify(series).matchAll(RE)) skippedBaranski.add(normalize(match[0]));
    continue;
  }
  scan(series, use);
}
for (const category of read("data/categories.json")) scan(category, { kind: "category", id: category.id });
for (const page of read("data/pages.json")) scan(page, { kind: "page", id: page.slug ?? page.id });
for (const post of read("data/posts.json")) scan(post, { kind: "blog", id: post.slug ?? post.id });

const urls = [...map.values()].sort((a, b) => a.url.localeCompare(b.url));
// снимка, която се ползва и от Barański, и от друг продукт, остава
skippedBaranski = [...skippedBaranski].filter((url) => !map.has(url));
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, "urls.json"), JSON.stringify(urls, null, 1));
const byKind = {};
for (const entry of urls) for (const kind of new Set(entry.uses.map((u) => u.kind))) byKind[kind] = (byKind[kind] ?? 0) + 1;
console.log(JSON.stringify({ distinct: urls.length, byKind, baranskiExcluded: skippedBaranski.length, out: join(OUT, "urls.json") }, null, 1));
