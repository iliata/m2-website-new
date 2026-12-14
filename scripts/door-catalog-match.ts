/**
 * Списък: всеки продукт на производителя на конфигуратора в раздел „Врати“ → колекция и модел в конфигуратора,
 * или „няма съвпадение“ с причината (DECISIONS.md № 124). Правилата са в lib/doors/catalog-match.ts.
 *
 *   npx tsx scripts/door-catalog-match.ts [набор.json]
 *
 * Без аргумент взима .door-data/public.json, ако го има, иначе демо набора. Нищо не записва.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { matchDoorProduct, normalizeDoorName } from "../lib/doors/catalog-match";
import { validateDataset } from "../lib/doors/dataset";

const ROOT = process.cwd();
const file = process.argv[2] ?? (existsSync(path.join(ROOT, ".door-data/public.json")) ? ".door-data/public.json" : "data/door-configurator/demo.json");
const checked = validateDataset(JSON.parse(readFileSync(path.resolve(ROOT, file), "utf8")));
if (!checked.ok) throw new Error(`Наборът ${file} не минава проверката`);
const ds = checked.dataset;
interface Row { slug: string; name: string; brand: string | null; collection: string | null; sectionId: string; variants: { name: string }[] }
const catalog = (JSON.parse(readFileSync(path.join(ROOT, "data/catalog.json"), "utf8")) as { series: Row[] }).series;
const maker = normalizeDoorName(ds.manufacturer);
const ours = catalog.filter((s) => s.sectionId === "doors" && (normalizeDoorName(s.brand ?? "").startsWith(maker) || normalizeDoorName(s.name).includes(maker)));

const count = { model: 0, collection: 0, none: 0 };
const lines: string[] = [];
const used = new Set<string>();
for (const s of ours) {
  const m = matchDoorProduct(ds, { slug: s.slug, name: s.name, brand: s.brand, collection: s.collection, variantNames: s.variants.map((v) => v.name) });
  count[m.kind]++;
  if (m.kind !== "none") used.add(m.collectionId);
  const label = (id: string) => ds.collections.find((c) => c.id === id)!;
  const target =
    m.kind === "model" ? `${label(m.collectionId).line ?? ""} ${label(m.collectionId).label} → модел ${ds.params.model.find((x) => x.id === m.modelId)!.label} (${m.rule})`
    : m.kind === "collection" ? `${label(m.collectionId).line ?? ""} ${label(m.collectionId).label} → само колекцията (${m.rule})`
    : `няма съвпадение: ${m.reason}${m.review ? " [за преглед]" : ""}`;
  lines.push(`${s.slug} | ${s.name} | ${target}`);
}
console.log(`Набор: ${ds.id} (${file}). Продукти на ${ds.manufacturer} в „Врати“: ${ours.length}.`);
console.log(`С модел: ${count.model}; само колекция: ${count.collection}; без съвпадение: ${count.none}.`);
const orphan = ds.collections.filter((c) => !used.has(c.id));
console.log(`Колекции в набора без продукт в каталога: ${orphan.length ? orphan.map((c) => `${c.line ?? ""} ${c.label}`).join(", ") : "няма"}.`);
console.log(lines.join("\n"));
