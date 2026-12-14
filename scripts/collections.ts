/**
 * Колекциите в каталога (DECISIONS.md № 139): отчет по категории и списък за преглед.
 *
 *   npx tsx --conditions=react-server scripts/collections.ts            отчетът → reports/collections-report.md
 *   npx tsx --conditions=react-server scripts/collections.ts --suggest  извежда наново познатите имена в
 *                                                                        data/collections.json (полето names) от данните
 *
 * `--suggest` пише само `names`; останалото във файла (марки, думи за прескачане, ръчните решения) остава.
 */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
// от източника, без публикуваното в местния панел: отчетът и списъкът за преглед са еднакви на всеки компютър
import { sourceCatalog as catalog } from "@/lib/catalog";
import { groupCollections, suggestNames, type CollectionRules } from "@/lib/catalog/collections";
import { CategoryTree } from "@/lib/catalog/routes";

const FILE = "data/collections.json";
const median = (list: number[]) => { const s = [...list].sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)] : 0; };

async function main() {
  const rules = JSON.parse(readFileSync(FILE, "utf8")) as CollectionRules;
  const categories = await catalog.categories();
  const tree = new CategoryTree(categories);
  const rootOf = (id: string) => tree.root(id)?.id;
  const all = (await catalog.listSeries()).filter((series) => !series.unlisted);
  if (process.argv.includes("--suggest")) {
    const scope = all.filter((series) => rules.nameRoots.includes(rootOf(series.categoryId) ?? ""));
    const found = suggestNames(scope, rules);
    rules.names = Object.fromEntries(Object.entries(found).sort(([a], [b]) => a.localeCompare(b)).map(([brand, names]) => [brand, names.map((item) => item.name)]));
    writeFileSync(FILE, `${JSON.stringify(rules, null, 2)}\n`);
    console.log(Object.entries(found).map(([brand, names]) => `${brand}: ${names.length} имена`).join("; "));
    return;
  }
  const report = groupCollections(all, rootOf, rules);
  const lines: string[] = ["# Колекциите в каталога", "", "Изведен от `scripts/collections.ts` по правилата в `data/collections.json` (DECISIONS.md № 139).", "",
    "| Раздел | Категория | Продукти | Какво е колекция | Колекции | Модели в колекция (мин / медиана / макс) | Колекции с 1 модел (обикновена карта) | Без колекция |", "|---|---|---:|---|---:|---|---:|---:|"];
  const byCategory = new Map<string, typeof all>();
  for (const series of all) (byCategory.get(series.categoryId) ?? byCategory.set(series.categoryId, []).get(series.categoryId)!).push(series);
  const totals = { collections: 0, inCollections: 0, single: 0, review: 0, seriesCollections: 0 };
  const rows: [string, string][] = [];
  for (const [id, list] of byCategory) {
    const category = tree.get(id);
    const root = rootOf(id) ?? "";
    const grouped = rules.fieldRoots.includes(root) || rules.nameRoots.includes(root);
    let cells: string;
    if (grouped) {
      const cols = report.collections.filter((item) => item.categoryId === id);
      const sizes = cols.map((item) => item.members.length);
      const single = report.single.filter((series) => series.categoryId === id).length;
      const review = report.review.filter((item) => item.series.categoryId === id).length;
      totals.collections += cols.length; totals.inCollections += sizes.reduce((a, b) => a + b, 0); totals.single += single; totals.review += review;
      cells = `${rules.fieldRoots.includes(root) ? "марка + полето „колекция“" : "марка + име на серия в името"} | ${cols.length} | ${sizes.length ? `${Math.min(...sizes)} / ${median(sizes)} / ${Math.max(...sizes)}` : "—"} | ${single} | ${review}`;
    } else {
      const multi = list.filter((series) => series.variants.length >= rules.minModels);
      const sizes = multi.map((series) => series.variants.length);
      totals.seriesCollections += multi.length;
      cells = `серията (моделите са вариантите ѝ) | ${multi.length} | ${sizes.length ? `${Math.min(...sizes)} / ${median(sizes)} / ${Math.max(...sizes)}` : "—"} | ${list.length - multi.length} | 0`;
    }
    rows.push([`${category?.sectionId ?? ""} ${category?.name ?? id}`, `| ${category?.sectionId ?? ""} | ${category?.name ?? id} | ${list.length} | ${cells} |`]);
  }
  lines.push(...rows.sort(([a], [b]) => a.localeCompare(b, "bg")).map(([, row]) => row), "",
    `Общо в Баня: ${totals.collections} колекции с ${totals.inCollections} модела; ${totals.single} продукта с име на колекция, но сами в категорията си; ${totals.review} без колекция (за преглед).`,
    `Извън Баня: ${totals.seriesCollections} серии с поне ${rules.minModels} модела са колекции сами по себе си.`, "",
    "## Без колекция, по причина", "");
  const reasons = new Map<string, number>();
  for (const item of report.review) reasons.set(item.reason, (reasons.get(item.reason) ?? 0) + 1);
  const reasonText: Record<string, string> = { "no-brand": "в името няма марка и не започва с познато име", "no-name": "след марката няма познато име на колекция", ambiguous: "името започва с дума, която е колекция на две марки" };
  for (const [reason, count] of reasons) lines.push(`- ${reasonText[reason] ?? reason}: ${count}`);
  const candidates = new Map<string, number>();
  for (const item of report.review) if (item.candidate) candidates.set(`${item.brand ?? "?"} ${item.candidate}`, (candidates.get(`${item.brand ?? "?"} ${item.candidate}`) ?? 0) + 1);
  lines.push("", "Най-честите думи на мястото на колекцията, които не са в списъка (под прага или в спрените думи):", "",
    [...candidates].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([word, count]) => `${word} (${count})`).join(", "), "");
  mkdirSync("reports", { recursive: true });
  writeFileSync("reports/collections-report.md", `${lines.join("\n")}\n`);
  mkdirSync("data/review", { recursive: true });
  writeFileSync("data/review/collections.json", `${JSON.stringify(report.review.map((item) => ({ id: item.series.id, name: item.series.name, categoryId: item.series.categoryId, reason: item.reason, brand: item.brand, candidate: item.candidate })), null, 1)}\n`);
  console.log(lines.slice(-8).join("\n"));
  console.log(`колекции ${totals.collections}, модели ${totals.inCollections}, сами ${totals.single}, за преглед ${totals.review}, серии-колекции ${totals.seriesCollections}`);
}
main();
