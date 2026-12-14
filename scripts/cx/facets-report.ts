/**
 * Отчет за филтрите по категории (docs/plans/filters-facets.md): кои групи се показват, с какво покритие, и кои
 * чакат данни. Чете каталога и ползва същите функции като сайта.
 *   npx tsx --conditions=react-server scripts/cx/facets-report.ts > reports/facets-report.md
 */
import "../env-d";
import { accessoryCategories } from "../../content/catalog";
import { sections } from "../../config/sections";
import { sourceCatalog as catalog } from "../../lib/catalog";
import { buildDefs, buildRows } from "../../lib/catalog/facets/build";
import { emptyState, run } from "../../lib/catalog/facets/engine";
import { fileOf, filesOf } from "../../lib/catalog/facets/files";
import { buildSearchRows } from "../../lib/catalog/facets/search-index";
import { CategoryTree, categoryChain, isListed } from "../../lib/catalog/routes";
import type { Category, Series } from "../../lib/catalog/types";

const pct = (value: number) => `${Math.round(value * 100)}%`;

async function main() {
  const [all, categories] = await Promise.all([catalog.listSeries(), catalog.categories()]);
  const tree = new CategoryTree(categories);
  const chainOf = categoryChain(tree);
  const listed = all.filter(isListed);
  const lines: string[] = [];
  const report = (title: string, scope: Series[], children: Category[], fixed?: Record<string, string[]>) => {
    if (!scope.length) return;
    const built = buildRows(scope, tree);
    const defs = buildDefs(built.rows, built.labels, children);
    const result = run(built.rows, defs, emptyState(), { fixed });
    const shown = result.facets.map((view) => `${view.def.label} (${view.def.min > 0 ? pct(view.coverage) : "винаги"}, ${view.def.options.length})`);
    const hidden = (result.hidden ?? []).map((item) => `${item.label} (${pct(item.coverage)})`);
    lines.push(`| ${title} | ${result.total} | ${[...shown, ...(result.units.length ? ["Цена"] : [])].join("; ") || "—"} | ${hidden.join("; ") || "—"} |`);
  };
  lines.push("| Страница | Продукти | Показани групи (покритие, брой стойности) | Чакат данни (покритие) |", "|---|---|---|---|");
  for (const section of sections) {
    const inSection = listed.filter((series) => series.sectionId === section.id && !accessoryCategories.includes(tree.root(series.categoryId)?.slug ?? ""));
    const roots = tree.roots(section.id);
    report(`**${section.label}** (целият раздел)`, inSection, roots.flatMap((root) => (section.id === "doors" ? [] : tree.children(root.id))));
    for (const root of roots) {
      const scope = listed.filter((series) => tree.root(series.categoryId)?.id === root.id);
      report(root.name, scope, tree.children(root.id));
      if (root.id !== "cat-280") continue;
      for (const sub of tree.children(root.id)) {
        const inSub = scope.filter((series) => chainOf(series).includes(sub.slug));
        const files = filesOf(inSub, tree);
        report(`— ${sub.name}`, scope.filter((series) => files.includes(fileOf(series, tree) ?? "")), tree.children(sub.id), { vid: [sub.slug] });
      }
    }
  }
  console.log(lines.join("\n"));

  const sizes = new Map<string, number>();
  for (const name of filesOf(all, tree)) {
    const rows = buildRows(all.filter((series) => fileOf(series, tree) === name), tree).rows;
    sizes.set(name, JSON.stringify({ v: 1, rows }).length);
  }
  const total = [...sizes.values()].reduce((a, b) => a + b, 0);
  const search = JSON.stringify(buildSearchRows(all, tree)).length;
  console.log(`\nФайлове на индекса: ${sizes.size}, общо ${(total / 1024 / 1024).toFixed(2)} MB (без компресия); най-голям ${[...sizes].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, size]) => `${name} ${Math.round(size / 1024)} KB`).join(", ")}; медиана ${Math.round([...sizes.values()].sort((a, b) => a - b)[Math.floor(sizes.size / 2)] / 1024)} KB.`);
  console.log(`Индекс за търсенето: ${(search / 1024 / 1024).toFixed(2)} MB (без компресия).`);
}
main();
