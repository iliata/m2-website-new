import { lstatSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { frontTry } from "../content/front";
import { catalog } from "../lib/catalog";
import type { Product } from "../lib/catalog/types";
import { specCoverage, specCoverageMarkdown } from "./catalog-spec-coverage";
import {
  catalogImagePaths, catalogQualityExitCode, catalogQualityRules, checkCatalogQuality, isRemoteCatalogImage,
  type CatalogQualitySnapshot, type ToolProductReference,
} from "../lib/catalog/quality";

const root = path.resolve(import.meta.dirname, "..");
const output = path.join(root, "reports", "catalog-quality");
const floorFile = "data/visualizer/floors.json";
const materialFile = "data/visualizer/materials.json";

function readIndex(file: string, imageField: "atlas" | "src") {
  const index = JSON.parse(readFileSync(path.join(root, file), "utf8")) as Record<string, Record<string, unknown>>;
  return Object.entries(index).map(([value, entry]) => ({
    source: file,
    target: "variant" as const,
    value,
    image: typeof entry?.[imageField] === "string" ? entry[imageField] : undefined,
  }));
}

function visualReferences(): ToolProductReference[] {
  const floors = readIndex(floorFile, "atlas");
  const studio = readIndex(materialFile, "src");
  return [
    ...floors.map((entry) => ({ ...entry, tool: "dollhouse" as const })),
    ...[...floors, ...studio].map((entry) => ({ ...entry, tool: "visualizer" as const })),
    ...[...floors, ...studio].map(({ source, target, value }) => ({ source, target, value, tool: "finder" as const })),
    ...frontTry.floors.map(({ variantId, image }) => ({
      tool: "visualizer" as const, source: "content/front.ts:frontTry.floors", target: "variant" as const, value: variantId, image,
    })),
  ];
}

function scanLocalImages(images: Iterable<string>) {
  const publicDir = path.join(root, "public");
  const visited = new Map<string, "directory" | "file" | "other">();
  function kind(file: string) {
    const known = visited.get(file);
    if (known) return known;
    const stat = lstatSync(file, { throwIfNoEntry: false });
    const result = stat?.isDirectory() ? "directory" : stat?.isFile() ? "file" : "other";
    visited.set(file, result);
    return result;
  }
  function exists(image: string) {
    let segments: string[];
    try {
      segments = decodeURIComponent(image.split(/[?#]/, 1)[0]).split("/").filter(Boolean);
    } catch {
      return false;
    }
    if (!segments.length || segments.some((segment) => segment === "." || segment === ".."
      || /[\\:\x00-\x1f]/u.test(segment) || /[. ]$/u.test(segment))) return false;
    let file = publicDir;
    for (const [index, segment] of segments.entries()) {
      file = path.join(file, segment);
      if (kind(file) !== (index === segments.length - 1 ? "file" : "directory")) return false;
    }
    return true;
  }
  return new Map([...images].filter((image) => !isRemoteCatalogImage(image)).map((image) => [image, exists(image)]));
}

const md = (s: string) => s.replace(/[&<>|\r\n]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "|": "&#124;", "\r": " ", "\n": " " })[c] ?? c);

async function main(strict: boolean) {
  if (process.cwd() !== root && path.relative(root, process.cwd()) !== "") {
    throw new Error("Run the checker from the repository root.");
  }
  const [categories, series] = await Promise.all([catalog.categories(), catalog.listSeries()]);
  const snapshot: CatalogQualitySnapshot = { categories, series, references: visualReferences() };
  const localImages = scanLocalImages(catalogImagePaths(snapshot));
  const findings = checkCatalogQuality({ ...snapshot, localImages });
  const totals = { error: 0, warning: 0, info: 0 };
  const rules = Object.entries(catalogQualityRules).map(([ruleId, rule]) => ({
    ruleId, ...rule, severity: ruleId === "CQ009" ? "info / warning" : rule.severity, findings: 0,
    errors: 0, warnings: 0, information: 0,
  }));
  const byRule = new Map(rules.map((rule) => [rule.ruleId, rule]));
  for (const finding of findings) {
    totals[finding.severity]++;
    const rule = byRule.get(finding.ruleId)!;
    rule.findings++;
    rule[finding.severity === "error" ? "errors" : finding.severity === "warning" ? "warnings" : "information"]++;
  }
  const scope = { categories: categories.length, series: series.length, variants: series.reduce((n, item) => n + item.variants.length, 0), localImages: localImages.size };
  const report = { scope, totals, rules, findings };
  const lines = [
    "# Catalog quality", "",
    `Scope: ${scope.categories} categories, ${scope.series} series, ${scope.variants} variants, ${scope.localImages} distinct local image paths.`, "",
    `Findings: ${totals.error} errors, ${totals.warning} warnings, ${totals.info} information entries.`, "",
    "| Rule | Severity | Findings |", "| --- | --- | ---: |",
    ...rules.map(({ ruleId, severity, findings }) => `| ${ruleId} | ${severity} | ${findings} |`),
  ];
  for (const [heading, filtered] of [
    ["Errors", findings.filter((row) => row.severity === "error")],
    ["Warnings", findings.filter((row) => row.severity === "warning")],
    ["Information", findings.filter((row) => row.severity === "info")],
  ] as const) {
    lines.push("", `## ${heading}`, "", "| Rule | Entity | Field | Message | Count |", "| --- | --- | --- | --- | ---: |");
    for (const row of filtered) {
      lines.push(`| ${row.ruleId} | ${md(row.entityType + ":" + row.entityId)} | ${md(row.field)} | ${md(row.message)} | ${row.count ?? ""} |`);
    }
  }
  mkdirSync(output, { recursive: true });
  writeFileSync(path.join(output, "report.json"), JSON.stringify(report, null, 2) + "\n");
  writeFileSync(path.join(output, "report.md"), lines.join("\n") + "\n");
  const rawProducts: Product[] = JSON.parse(readFileSync(path.join(root, "data", "products.json"), "utf8"));
  const coverage = specCoverage(categories, series, rawProducts);
  writeFileSync(path.join(output, "spec-coverage.json"), JSON.stringify(coverage, null, 2) + "\n");
  writeFileSync(path.join(output, "spec-coverage.md"), specCoverageMarkdown(coverage));
  console.table(rules.map(({ ruleId, severity, findings }) => ({ ruleId, severity, findings })));
  console.log(`${totals.error} errors, ${totals.warning} warnings, ${totals.info} information entries.`);
  for (const row of findings.filter((row) => row.count !== undefined)) console.log(`${row.field}: ${row.count} · ${row.message}`);
  console.log(`Reports: ${output}`);
  process.exitCode = catalogQualityExitCode(findings, strict);
}

const args = process.argv.slice(2);
if (args.length > 1 || args.some((arg) => arg !== "--strict")) {
  console.error("Usage: npm run catalog:quality -- [--strict]");
  process.exitCode = 1;
} else {
  main(args.includes("--strict")).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "Catalog quality check failed.");
    process.exitCode = 1;
  });
}
