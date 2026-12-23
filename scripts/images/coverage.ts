/**
 * Отчетът за покритието на огледалото (docs/IMAGES.md): огледани / изтеглени, но некачени / неуспели / ги няма и на
 * стария сайт / неопитвани, общо и по раздел, плюс списъкът на липсващите снимки по продукт (за NEEDINFO:
 * „нужна е снимка от М2 или от производителя“).
 *   npx tsx --conditions=react-server scripts/images/coverage.ts [папка за отчета=<state>]
 * Чете <state>/urls.json (collect-urls.mjs) и <state>/manifest.json; пише coverage.md и missing-by-product.json.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { MIRROR_STATES, mirrorCoverageCounts, missingByProduct, type ImageUse, type MirrorManifest } from "../../lib/images/coverage";

const STATE = process.env.M2_MIRROR_STATE || "D:/dev-cache/image-mirror";
const OUT = process.argv[2] || STATE;
type Use = { kind: string; id: string; sectionId?: string; categoryId?: string; brand?: string };
const LABEL: Record<string, string> = {
  mirrored: "в R2", downloaded: "изтеглени, още не качени", failed: "неуспели (ще се опитат пак)",
  not_found: "ги няма и на стария сайт", not_attempted: "неопитвани",
};

async function main() {
  const { sourceCatalog } = await import("../../lib/catalog");
  const { CategoryTree, seriesHref } = await import("../../lib/catalog/routes");
  const [categories, series] = await Promise.all([sourceCatalog.categories(), sourceCatalog.listSeries()]);
  const tree = new CategoryTree(categories);
  const byId = new Map(series.map((s) => [s.id, s]));
  const urls: { url: string; uses: Use[] }[] = JSON.parse(readFileSync(path.join(STATE, "urls.json"), "utf8"));
  const manifestFile = path.join(STATE, "manifest.json");
  const manifest: MirrorManifest | null = existsSync(manifestFile) ? JSON.parse(readFileSync(manifestFile, "utf8")) : null;

  const groupOf = (use: Use) => (use.kind === "catalog" ? use.sectionId ?? "catalog" : use.kind);
  const uses: ImageUse[] = urls.flatMap(({ url, uses }) =>
    uses.map((use) => {
      const s = use.kind === "catalog" ? byId.get(use.id) : undefined;
      const href = s ? seriesHref(s, tree) : use.kind === "blog" ? `/blog/${use.id}` : undefined;
      const label = s ? [s.brand, s.name].filter(Boolean).join(" ") : `${use.kind}: ${use.id}`;
      return { url, key: `${use.kind}:${use.id}`, label, href, group: groupOf(use) };
    }),
  );

  const total = mirrorCoverageCounts(urls.map((u) => u.url), manifest);
  const groups = [...new Set(uses.map((u) => u.group))].sort();
  const perGroup = groups.map((g) => ({ group: g, ...mirrorCoverageCounts(uses.filter((u) => u.group === g).map((u) => u.url), manifest) }));
  const missing = missingByProduct(uses, manifest);

  const lines = [
    "# Огледалото на снимките: покритие", "",
    `Към ${new Date().toLocaleString("bg-BG")}; манифест: ${manifest ? "да" : "няма"}.`, "",
    `| | ${MIRROR_STATES.map((s) => LABEL[s]).join(" | ")} | общо |`,
    `| --- | ${MIRROR_STATES.map(() => "---:").join(" | ")} | ---: |`,
    `| **всички** | ${MIRROR_STATES.map((s) => total[s]).join(" | ")} | ${total.total} |`,
    ...perGroup.map((r) => `| ${r.group} | ${MIRROR_STATES.map((s) => r[s]).join(" | ")} | ${r.total} |`),
    "", "Група „раздел“ брои адреса във всеки раздел, където се ползва, затова сумата по раздели може да е по-голяма.",
    "", `## Нужна е снимка от М2 или от производителя (${missing.length} продукта/страници, ${new Set(missing.flatMap((m) => m.urls)).size} снимки)`, "",
    "| Раздел | Продукт | Снимки, които липсват и на стария сайт |", "| --- | --- | --- |",
    ...missing.map((m) => `| ${m.group} | ${m.href ? `[${m.label}](${m.href})` : m.label} | ${m.urls.map((u) => u.replace("https://m2-bg.com/img/", "")).join(", ")} |`),
  ];
  writeFileSync(path.join(OUT, "coverage.md"), lines.join("\n") + "\n");
  writeFileSync(path.join(OUT, "missing-by-product.json"), JSON.stringify({ generatedAt: new Date().toISOString(), total, perGroup, missing }, null, 1));
  console.log(JSON.stringify({ total, missingProducts: missing.length }));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
