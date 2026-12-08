import { getSection } from "../config/sections";
import { CategoryTree, categoryChain, seriesHref } from "../lib/catalog/routes";
import { specGroupOf, specRows, specSchemas, type SpecGroup } from "../lib/catalog/spec-card";
import type { Category, Product, Series } from "../lib/catalog/types";

type AttributeRow = { attributes: Record<string, string> };
const filled = (value: unknown) => Array.isArray(value) ? value.length > 0
  : value !== null && value !== undefined && (typeof value !== "string" || value.trim() !== "");
const rate = (count: number, total: number) => total ? Math.round(count / total * 10000) / 100 : 0;

function inventory<T>(rows: T[], values: (row: T) => Record<string, unknown>) {
  const entries = new Map<string, { present: number; filled: number; examples: string[] }>();
  for (const row of rows) for (const [key, value] of Object.entries(values(row))) {
    const item = entries.get(key) ?? { present: 0, filled: 0, examples: [] };
    item.present++;
    if (filled(value)) {
      item.filled++;
      const sample = typeof value === "string" ? value.trim() : JSON.stringify(value);
      if (item.examples.length < 3 && !item.examples.includes(sample)) item.examples.push(sample.slice(0, 100));
    }
    entries.set(key, item);
  }
  return [...entries].sort(([a], [b]) => a.localeCompare(b, "bg")).map(([field, item]) =>
    ({ field, ...item, total: rows.length, fillRate: rate(item.filled, rows.length) }));
}

export function specCoverage(categories: Category[], all: Series[], sourceProducts: Product[]) {
  const tree = new CategoryTree(categories);
  const chainOf = categoryChain(tree);
  const attributeInventory = (rows: AttributeRow[]) => inventory(rows, (row) => row.attributes);
  const byGroup = Map.groupBy(all, (series) => specGroupOf(series, tree));
  const groups = [...byGroup].map(([group, series]) => {
    const schema = specSchemas[group];
    const variants = series.reduce((count, row) => count + row.variants.length, 0);
    const known = new Map<string, number>();
    for (const row of series) for (const variant of row.variants) for (const spec of specRows(group, row, variant)) {
      if (spec.value) known.set(spec.key, (known.get(spec.key) ?? 0) + 1);
    }
    const fields = [
      ...schema.key.map((field) => ({ field, importance: "key" as const })),
      ...schema.secondary.map((field) => ({ field, importance: "secondary" as const })),
    ].map(({ field: { key, label, format, source }, importance }) => {
      const count = known.get(key) ?? 0;
      return { key, label, importance, format, source, filled: count, missing: variants - count, fillRate: rate(count, variants) };
    });
    const representative = series.find((row) => row.variants.some((v) => v.images.some((image) => image.startsWith("/")))) ?? series[0];
    const categoryPaths = [...new Set(series.map((row) => [getSection(row.sectionId).href.slice(1), ...chainOf(row).reverse()].join("/")))].sort();
    return { group, name: schema.name, series: series.length, variants, categoryPaths, examplePath: seriesHref(representative, tree), fields };
  }).sort((a, b) => a.group.localeCompare(b.group));
  const variants = all.flatMap((series) => series.variants);
  const mostMissingKey = groups.flatMap(({ group, name, variants, fields }) => fields
    .filter((field) => field.importance === "key" && field.missing > 0)
    .map((field) => ({ group, name, variants, ...field })))
    .sort((a, b) => b.missing - a.missing || a.group.localeCompare(b.group) || a.key.localeCompare(b.key)).slice(0, 10);
  const rawByCategory = Map.groupBy(sourceProducts, (item) => item.categoryId);
  const renderedByCategory = Map.groupBy(all, (item) => item.categoryId);
  const categoryMap = categories.map(({ id, slug, name, parentId, sectionId }) => ({
    id, slug, name, parentId, sectionId, sourceRows: rawByCategory.get(id)?.length ?? 0,
    renderedSeries: renderedByCategory.get(id)?.length ?? 0,
    renderedVariants: (renderedByCategory.get(id) ?? []).reduce((count, row) => count + row.variants.length, 0),
    groups: [...new Set<SpecGroup>((renderedByCategory.get(id) ?? []).map((row) => specGroupOf(row, tree)))],
  }));
  return {
    scope: { categories: categories.length, series: all.length, variants: variants.length, sourceProducts: sourceProducts.length },
    groups, mostMissingKey, categoryMap,
    inventory: {
      sourceAttributes: attributeInventory(sourceProducts), renderedAttributes: attributeInventory(all),
      variantFormats: inventory(variants, ({ format }) => ({ ...format })),
      variantFields: inventory(variants, ({ formatLabel, colorName, tone, plankKind }) => ({
        formatLabel, colorName, tone: tone?.confident ? tone.value : undefined, plankKind: plankKind?.confident ? plankKind.value : undefined,
      })),
      seriesFields: inventory(all, ({ brand, collection, productType }) => ({ brand, collection, productType })),
      confirmedCharacteristics: inventory(all, ({ characteristics }) => Object.fromEntries(
        Object.entries(characteristics).map(([field, fact]) => [field, fact.confident ? fact.value : undefined]),
      )),
    },
  };
}

export function specCoverageMarkdown(report: ReturnType<typeof specCoverage>) {
  const table = (headers: string[], rows: (string | number)[][]) => [headers, headers.map(() => "---"), ...rows]
    .map((row) => "| " + row.map((cell) => String(cell).replace(/[|\r\n]/g, " ")).join(" | ") + " |");
  return [
    "# Specification coverage", "",
    `Scope: ${report.scope.categories} categories, ${report.scope.series} series, ${report.scope.variants} rendered variants and ${report.scope.sourceProducts} raw product rows.`, "",
    "## Ten key fields with the most missing variants", "",
    ...table(["Group", "Field", "Missing", "Fill rate"], report.mostMissingKey.map((row) => [row.name, row.label, row.missing, row.fillRate + "%"])),
    ...report.groups.flatMap((group) => [
      "", `## ${group.name} (${group.variants} variants)`, "",
      ...table(["Field", "Importance", "Format", "Source", "Known", "Missing", "Fill rate"], group.fields.map((row) =>
        [row.label, row.importance, row.format, row.source, row.filled, row.missing, row.fillRate + "%"])),
      "", "Category paths: " + group.categoryPaths.map((path) => "`" + path + "`").join(", "),
    ]),
    ...Object.entries(report.inventory).flatMap(([name, fields]) => [
      "", `## Inventory · ${name}`, "",
      ...table(["Field", "Present", "Filled", "Total", "Fill rate", "Examples"], fields.map((row) =>
        [row.field, row.present, row.filled, row.total, row.fillRate + "%", row.examples.join(" · ")])),
    ]),
    "", "## Category map", "",
    ...table(["ID", "Slug", "Parent", "Department", "Raw rows", "Rendered series", "Rendered variants", "Spec groups"], report.categoryMap.map((row) =>
      [row.id, row.slug, row.parentId ?? "—", row.sectionId ?? "—", row.sourceRows, row.renderedSeries, row.renderedVariants, row.groups.join(", ")])),
    "",
  ].join("\n");
}
