/**
 * Каталогът на парчета за Cloudflare Workers (lib/catalog/shards.ts) → `.shards/` (извън git).
 *
 *   npm run shards
 *
 * Чете каталога както сайта (lib/catalog, без публикуваното от панела) и записва:
 *   - парчетата на каталога (серии по адрес, списъци по категория, индекс за търсене …);
 *   - `related/<n>.json`: подбраните „подобни“ и „от колекцията“ за всяка серия (lib/catalog/related.ts);
 *   - `derived/<име>.json`: сметнатото, което зависи само от каталога (визуализаторът, „Помещения“);
 *   - `agent-index/…`: самоличност и адрес на продуктите, без цени (lib/catalog/agent-index-shards.ts);
 *   - `agent-index-priced/…`: индекс с публичните цени, ако е даден `M2_AGENT_CATALOG_ORIGIN`;
 *   - `redirects/…`: пренасочванията от старите адреси (lib/content/redirect-shards.ts), за proxy.ts;
 *   - `pages.json`: адресите на страниците на каталога, които сборката записва като готови страници
 *     (lib/catalog/page-paths.ts). Чете го само scripts/cf-build.mjs; не се качва.
 *
 * `npm run cf:build` копира папката в статичните файлове на Worker-а под `/_data/`.
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
// публикуваното от панела е местно (.admin-local): парчетата са от източника, както ще е на живо
process.env.SITE_DATA_FILE = path.join(ROOT, ".shards-no-site-data.json");
process.env.CONTENT_DATA_FILE = path.join(ROOT, ".shards-no-content-data.json");
delete process.env.M2_CATALOG;

const OUT = process.env.M2_SHARD_DIR || path.join(ROOT, ".shards");

async function main() {
  const { sourceCatalog } = await import("../lib/catalog");
  const { buildShards, bucketOf, SERIES_BUCKETS } = await import("../lib/catalog/shards");
  const { relatedRecord, relatedFile } = await import("../lib/catalog/related");
  const { CategoryTree } = await import("../lib/catalog/routes");
  const { visualizerFloors } = await import("../lib/catalog/visualizer");
  const { studioMaterials, studioRooms } = await import("../lib/visualizer/studio-catalog");
  const { buildAgentIndexShards } = await import("../lib/catalog/agent-index-shards");
  const { catalogOrigin } = await import("../lib/catalog/agent-index");
  const { emptySiteData, sofiaToday } = await import("../lib/catalog/site-fields");
  const { catalogPagePaths } = await import("../lib/catalog/page-paths");
  const { buildRedirectTable } = await import("../lib/content/redirect-table");
  const { buildRedirectShards } = await import("../lib/content/redirect-shards");
  const { baseRedirects } = await import("../lib/content/redirects-base");

  const [categories, series] = await Promise.all([sourceCatalog.categories(), sourceCatalog.listSeries()]);
  const files = buildShards(categories, series);

  // подбраните до всеки продукт: смятат се от сериите на раздела му
  const tree = new CategoryTree(categories);
  const bySection = new Map<string, typeof series>();
  for (const s of series) {
    const key = s.sectionId ?? "";
    const list = bySection.get(key);
    if (list) list.push(s);
    else bySection.set(key, [s]);
  }
  const related = new Map<string, Record<string, unknown>>();
  for (const s of series) {
    const file = relatedFile(s.slug);
    let record = related.get(file);
    if (!record) related.set(file, (record = {}));
    if (!(s.slug in record)) record[s.slug] = relatedRecord(s, s.sectionId ? bySection.get(s.sectionId)! : [], tree);
  }
  for (const [file, record] of related) files.set(file, JSON.stringify(record));

  const derived: Record<string, unknown> = {
    "visualizer-floors": await visualizerFloors(),
    "studio-materials": await studioMaterials(),
    "studio-rooms": await studioRooms(),
  };
  for (const [name, value] of Object.entries(derived)) files.set(`derived/${name}.json`, JSON.stringify(value));

  const origin = catalogOrigin(process.env.M2_AGENT_CATALOG_ORIGIN);
  const published = emptySiteData();
  // Aliases need the price-free lookup even when the signed index has no configured origin.
  for (const [name, text] of buildAgentIndexShards(categories, series, published, origin ?? "https://example.invalid")) files.set(name, text);
  if (origin) for (const [name, text] of buildAgentIndexShards(categories, series, published, origin, sofiaToday())) files.set(name, text);

  // старите адреси (301): таблицата е без публикуваното от панела, както каталогът
  const redirectTable = buildRedirectTable(baseRedirects());
  for (const [name, text] of buildRedirectShards(redirectTable)) files.set(name, text);

  const pages = catalogPagePaths(categories, series);
  files.set("pages.json", JSON.stringify(pages));

  rmSync(OUT, { recursive: true, force: true });
  const dirs = new Set<string>();
  let bytes = 0;
  let largest = { name: "", size: 0 };
  for (const [name, text] of files) {
    const file = path.join(OUT, name);
    const dir = path.dirname(file);
    if (!dirs.has(dir)) {
      mkdirSync(dir, { recursive: true });
      dirs.add(dir);
    }
    writeFileSync(file, text);
    const size = Buffer.byteLength(text);
    bytes += size;
    if (size > largest.size) largest = { name, size };
  }
  void bucketOf;
  const kinds = new Map<string, number>();
  for (const page of pages) kinds.set(page.kind, (kinds.get(page.kind) ?? 0) + 1);
  console.log(`Страници за записване: ${pages.length} (${[...kinds].map(([kind, n]) => `${kind}: ${n}`).join(", ")})`);
  console.log(`Парчета: ${files.size} файла, ${(bytes / 1024 / 1024).toFixed(1)} MB в ${path.relative(ROOT, OUT) || OUT}`);
  console.log(`Серии: ${series.length} в ${SERIES_BUCKETS} кофи. Най-голям файл: ${largest.name} (${(largest.size / 1024).toFixed(0)} KB)`);
  console.log(`Пренасочвания: ${redirectTable.exact.size} точни адреса и ${redirectTable.patterns.length} шаблона`);
  console.log(origin ? `Каталожен индекс за агента: адрес ${origin}` : "Каталожен индекс: само за пренасочване (няма валиден M2_AGENT_CATALOG_ORIGIN)");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
