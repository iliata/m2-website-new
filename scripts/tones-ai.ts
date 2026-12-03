/**
 * Поглед от Claude Code (AI, решение 4 и 8) върху снимките, при които измерването е несигурно.
 * НЕ през API: агентите в Claude Code гледат малките снимки и пишат data/enrichment/out/tones-NNN.json.
 *
 *   npm run tones-ai -- export 50   → малки снимки (320 px) в D:/dev-cache/tone-thumbs + пакети в data/enrichment/batches/tones-NNN.json
 *   npm run tones-ai -- merge       → резултатите на агентите влизат в data/enrichment/tones.json
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import type { Tone } from "../lib/catalog/types";

const ROOT = path.resolve(import.meta.dirname, "..");
const THUMBS = "D:/dev-cache/tone-thumbs";
const BATCHES = path.join(ROOT, "data/enrichment/batches");
const OUT = path.join(ROOT, "data/enrichment/out");
const TONES = path.join(ROOT, "data/enrichment/tones.json");
const TONE_VALUES: Tone[] = ["white", "light", "natural", "grey", "dark"];

type ToCheck = { id: string; series: string; name: string; image: string; measured: string; why: string };
type AiTone = { tone: Tone; confident: boolean; note: string };

const readJson = <T>(f: string, fallback: T): T => (existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as T) : fallback);

async function exportBatches(size: number) {
  mkdirSync(THUMBS, { recursive: true });
  mkdirSync(BATCHES, { recursive: true });
  const done = new Set(
    readdirSync(OUT)
      .filter((f) => f.startsWith("tones-"))
      .flatMap((f) => Object.keys(readJson<Record<string, AiTone>>(path.join(OUT, f), {}))),
  );
  const items = readJson<ToCheck[]>(path.join(ROOT, "data/enrichment/tones-to-check.json"), []).filter((x) => !done.has(x.id));
  const existing = readdirSync(BATCHES).filter((f) => f.startsWith("tones-")).length;
  for (let i = 0; i < items.length; i += size) {
    const batch = [];
    for (const x of items.slice(i, i + size)) {
      const thumb = path.join(THUMBS, `${x.id}.jpg`).replaceAll("\\", "/");
      if (!existsSync(thumb)) await sharp(x.image).resize({ width: 320, withoutEnlargement: true }).jpeg({ quality: 80 }).toFile(thumb);
      batch.push({ id: x.id, series: x.series, name: x.name, thumb, measured: x.measured, why: x.why });
    }
    const n = String(existing + i / size + 1).padStart(3, "0");
    writeFileSync(path.join(BATCHES, `tones-${n}.json`), JSON.stringify(batch, null, 1) + "\n");
    console.log(`tones-${n}.json: ${batch.length}`);
  }
  console.log(`За поглед: ${items.length}`);
}

/** измерването от предишна бележка: „измерено по снимката (…)“ или „AI по снимката: … (измерено: …)“ */
const earlierMeasure = (note: string) => note.match(/\(измерено: (.*)\)$/)?.[1] ?? note.match(/^измерено по снимката \((.*)\)$/)?.[1] ?? "—";

function merge() {
  const tones = readJson<Record<string, AiTone>>(TONES, {});
  /** измерването — от списъка за поглед, за да може merge да се пуска многократно */
  const measured = new Map(readJson<ToCheck[]>(path.join(ROOT, "data/enrichment/tones-to-check.json"), []).map((x) => [x.id, x.measured]));
  let accepted = 0;
  let confident = 0;
  const rejected: string[] = [];
  for (const f of readdirSync(OUT).filter((f) => f.startsWith("tones-"))) {
    for (const [id, t] of Object.entries(readJson<Record<string, AiTone>>(path.join(OUT, f), {}))) {
      if (!tones[id]) rejected.push(`${f} ${id}: няма такъв вариант`);
      else if (!TONE_VALUES.includes(t.tone)) rejected.push(`${f} ${id}: непозволен тон „${t.tone}“`);
      else {
        tones[id] = { tone: t.tone, confident: t.confident === true, note: `AI по снимката: ${t.note} (измерено: ${measured.get(id) ?? earlierMeasure(tones[id].note)})` };
        accepted++;
        if (t.confident === true) confident++;
      }
    }
  }
  writeFileSync(TONES, JSON.stringify(tones, null, 1) + "\n");
  writeFileSync(path.join(ROOT, "data/enrichment/tones-rejected.txt"), rejected.join("\n") + "\n");
  console.log(`Приети: ${accepted}; сигурни след поглед: ${confident}; за собственика: ${accepted - confident}; отхвърлени: ${rejected.length}`);
}

const [cmd, arg] = process.argv.slice(2);
if (cmd === "export") await exportBatches(Number(arg ?? 50));
else if (cmd === "merge") merge();
else console.log("npm run tones-ai -- export 50 | merge");
