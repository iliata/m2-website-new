/**
 * Вратите и дръжките Barański за каталога, от набора на конфигуратора (решение № 125):
 *
 *   npx tsx scripts/door-catalog.ts [набор.json]      по подразбиране .door-data/public.json
 *   npm run catalog && npm run redirects              после: каталогът и пренасочванията
 *
 * Пише data/door-catalog.json (сериите без цени: една на колекция с моделите като варианти, една на модел дръжка)
 * и чертежите в public/img/door-drawings/. Цените не се записват тук: слагат се при зареждане на каталога от набора,
 * с който върви сборката (lib/doors/catalog-products.ts → applyDoorPrices). Пуска се наново при нова ценова листа
 * или ново четене на отчетите; същият набор дава същите файлове.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { DOOR_DRAWING_DIR, applyDoorPrices, doorCatalogOf } from "../lib/doors/catalog-products";
import { validateDataset } from "../lib/doors/dataset";

const ROOT = path.resolve(import.meta.dirname, "..");
const file = path.resolve(ROOT, process.argv[2] ?? ".door-data/public.json");
if (!existsSync(file)) {
  console.error(`Няма такъв набор: ${file}\nПърво: npx tsx scripts/door-prices.ts --markup <коефициент>`);
  process.exit(1);
}
const check = validateDataset(JSON.parse(readFileSync(file, "utf8")));
if (!check.ok) {
  console.error("Наборът не минава проверката:\n" + check.errors.join("\n"));
  process.exit(1);
}
const ds = check.dataset;
if (ds.demo) console.warn("Внимание: наборът е демо. В каталога влизат демо колекции.");
const catalog = doorCatalogOf(ds);

const dir = path.join(ROOT, "public", DOOR_DRAWING_DIR);
mkdirSync(dir, { recursive: true });
for (const name of readdirSync(dir)) if (name.endsWith(".svg") && !catalog.drawings[name]) rmSync(path.join(dir, name));
for (const [name, svg] of Object.entries(catalog.drawings)) writeFileSync(path.join(dir, name), svg);
writeFileSync(path.join(ROOT, "data/door-catalog.json"), JSON.stringify({ dataset: catalog.dataset, entries: catalog.entries }, null, 1) + "\n");

// отчет: с цена и без цена според този набор (цените не се записват)
const priced = applyDoorPrices(catalog.entries.map((e) => e.series), ds);
const count = (root: string) => {
  const list = catalog.entries.flatMap((e, i) => (e.place.root === root ? [priced[i]] : []));
  const variants = list.flatMap((s) => s.variants);
  return { series: list.length, variants: variants.length, withPrice: variants.filter((v) => v.price).length };
};
const doors = count("interiorni-vrati");
const handles = count("drazhki-za-interiorni-vrati");
console.log(`Набор ${ds.id}`);
console.log(`Врати: ${doors.series} колекции, ${doors.variants} модела, с цена „от“ ${doors.withPrice}, при запитване ${doors.variants - doors.withPrice}`);
console.log(`Дръжки: ${handles.series} модела, ${handles.variants} варианта, с цена ${handles.withPrice}, при запитване ${handles.variants - handles.withPrice}`);
console.log(`Чертежи: ${Object.keys(catalog.drawings).length} файла в public${DOOR_DRAWING_DIR}/`);
for (const [i, e] of catalog.entries.entries()) {
  if (e.place.root !== "interiorni-vrati") continue;
  const s = priced[i];
  console.log(`  ${s.brand} ${s.collection}: ${s.variants.length} модела, с цена ${s.variants.filter((v) => v.price).length}`);
}
