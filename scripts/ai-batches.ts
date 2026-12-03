/**
 * AI обогатяване В CLAUDE CODE (решение 8, Фаза 2 — нищо не минава през Claude API).
 *
 *   npm run ai -- export [размер]   → data/enrichment/batches/series-NNN.json  (входът за агентите)
 *   (Claude Code агентите четат всеки пакет и пишат data/enrichment/out/series-NNN.json по docs/DATA.md)
 *   npm run ai -- merge             → проверява резултатите и ги слива в data/enrichment/series-facts.json
 *                                      и data/enrichment/color-names.json
 *
 * Проверката при сливане (нищо не се измисля):
 *   - всяка стойност има цитат, който НАИСТИНА е в описанието на серията;
 *   - стойностите са само от позволените;
 *   - името на цвета съдържа само думи от оригиналното име на продукта.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { SeriesFactsFile } from "../lib/catalog/enrich";
import { RICH_SECTIONS } from "../lib/catalog/group";
import type { Series } from "../lib/catalog/types";

const ROOT = path.resolve(import.meta.dirname, "..");
const DIR = path.join(ROOT, "data/enrichment");
const [cmd = "export", sizeArg] = process.argv.slice(2);

const htmlToText = (html: string) =>
  html
    .replace(/<\/(p|li|h\d|div|br)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n+/g, "\n")
    .trim();

const norm = (s: string) => s.toLowerCase().replace(/[„“"'«»]/g, "").replace(/\s+/g, " ").trim();

function loadSeries(): Series[] {
  return (JSON.parse(readFileSync(path.join(ROOT, "data/catalog.json"), "utf8")) as { series: Series[] }).series;
}

if (cmd === "export") {
  const size = Number(sizeArg ?? 25);
  const series = loadSeries().filter((s) => RICH_SECTIONS.includes(s.sectionId));
  const done = existsSync(path.join(DIR, "series-facts.json"))
    ? new Set(Object.keys(JSON.parse(readFileSync(path.join(DIR, "series-facts.json"), "utf8"))))
    : new Set<string>();
  // аксесоарите (первази, профили, подложки, инструменти) нямат характеристиките от заданието — без AI
  const ACCESSORY = ["skirting", "profile", "underlay", "tool"];
  const todo = series.filter((s) => !done.has(s.slug) && !ACCESSORY.includes(s.characteristics.material?.value ?? ""));
  mkdirSync(path.join(DIR, "batches"), { recursive: true });
  mkdirSync(path.join(DIR, "out"), { recursive: true });
  // номерата продължават след вече обработените пакети (out/), за да не се презапишат резултатите на агентите
  let n = Math.max(0, ...readdirSync(path.join(DIR, "out")).map((f) => Number(f.match(/^series-(\d+)\.json$/)?.[1] ?? 0)));
  const first = n + 1;
  for (let i = 0; i < todo.length; i += size) {
    const batch = todo.slice(i, i + size).map((s) => ({
      slug: s.slug,
      name: s.name,
      material: s.characteristics.material?.value ?? null,
      known: Object.fromEntries(Object.entries(s.characteristics).map(([k, f]) => [k, f?.value])),
      description: htmlToText(s.description),
      variants: s.variants.map((v) => ({ id: v.id, name: v.name, colorName: v.colorName })),
    }));
    const file = `series-${String(++n).padStart(3, "0")}.json`;
    writeFileSync(path.join(DIR, "batches", file), JSON.stringify(batch, null, 1) + "\n");
  }
  console.log(`Серии за обогатяване: ${todo.length} (вече готови: ${done.size}); пакети ${String(first).padStart(3, "0")}–${String(n).padStart(3, "0")} по ${size}`);
}

if (cmd === "merge") {
  const series = new Map(loadSeries().map((s) => [s.slug, s]));
  const factsFile = path.join(DIR, "series-facts.json");
  const colorsFile = path.join(DIR, "color-names.json");
  const facts: SeriesFactsFile = existsSync(factsFile) ? JSON.parse(readFileSync(factsFile, "utf8")) : {};
  const colors: Record<string, string> = existsSync(colorsFile) ? JSON.parse(readFileSync(colorsFile, "utf8")) : {};
  const allowed: Record<string, unknown[]> = {
    underfloorHeating: [true, false],
    moisture: ["none", "kitchen", "bathroom"],
    durability: ["bedroom", "home", "family", "commercial"],
    plankKind: ["narrow", "wide", "herringbone", "tile"],
  };
  const rejected: string[] = [];
  let accepted = 0;
  const outDir = path.join(DIR, "out");
  for (const file of existsSync(outDir) ? readdirSync(outDir).filter((f) => /^series-\d+\.json$/.test(f)) : []) {
    const out = JSON.parse(readFileSync(path.join(outDir, file), "utf8")) as {
      slug: string;
      facts?: Record<string, { value: unknown; confident: boolean; quote: string }>;
      colorNames?: Record<string, string>;
    }[];
    for (const item of out) {
      const s = series.get(item.slug);
      if (!s) {
        rejected.push(`${file}: непозната серия ${item.slug}`);
        continue;
      }
      const text = norm(htmlToText(s.description));
      const good: SeriesFactsFile[string]["facts"] = {};
      for (const [key, f] of Object.entries(item.facts ?? {})) {
        if (!allowed[key]) {
          rejected.push(`${item.slug}.${key}: непознато поле`);
          continue;
        }
        if (!allowed[key].includes(f.value)) {
          rejected.push(`${item.slug}.${key}: непозволена стойност ${JSON.stringify(f.value)}`);
          continue;
        }
        if (!f.quote?.trim() || !text.includes(norm(f.quote))) {
          rejected.push(`${item.slug}.${key}: цитатът го няма в описанието`);
          continue;
        }
        (good as Record<string, unknown>)[key] = { value: f.value, confident: !!f.confident, quote: f.quote.trim() };
        accepted++;
      }
      facts[item.slug] = { variantIds: s.variants.map((v) => v.id), facts: good };
      for (const [variantId, name] of Object.entries(item.colorNames ?? {})) {
        const v = s.variants.find((x) => x.id === variantId);
        if (!v) continue;
        const words = new Set(v.name.toLowerCase().split(/[\s/]+/));
        const ok = name.trim() && name.toLowerCase().split(/\s+/).every((w) => words.has(w));
        if (ok) colors[variantId] = name.trim();
        else rejected.push(`${variantId}: името „${name}“ съдържа думи извън оригиналното име`);
      }
    }
  }
  writeFileSync(factsFile, JSON.stringify(facts, null, 1) + "\n");
  writeFileSync(colorsFile, JSON.stringify(colors, null, 1) + "\n");
  writeFileSync(path.join(DIR, "rejected.txt"), rejected.join("\n") + "\n");
  console.log(`Приети стойности: ${accepted}; серии с резултат: ${Object.keys(facts).length}; имена на цветове: ${Object.keys(colors).length}; отхвърлени: ${rejected.length} (data/enrichment/rejected.txt)`);
}
