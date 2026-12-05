/**
 * Тон по първата снимка на всеки вариант (решение 4, Фаза 2) — Подове, Стени, Навън.
 *
 *   npm run tones
 *
 * 1. Сваля първата снимка (само ако я няма) в D:/dev-cache/tone-images/ — НЕ в проекта и НЕ на C:.
 *    Една заявка наведнъж, 1,5 s между заявките (като изтеглянето).
 * 2. Мери средния цвят от средата на снимката (sharp) → тон (lib/catalog/tone.ts).
 *    Снимка с много различни цветове (стая, а не дъска) → несигурно.
 * 3. data/enrichment/tones.json — всички; data/enrichment/tones-to-check.json — несигурните,
 *    за поглед от Claude Code (AI, решение 4) и после за прегледа на собственика.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { RICH_SECTIONS } from "../lib/catalog/group";
import { rgbToLab, toneFromRgb } from "../lib/catalog/tone";
import type { Material, Series } from "../lib/catalog/types";

const ROOT = path.resolve(import.meta.dirname, "..");
const CACHE = "D:/dev-cache/tone-images";
/** 1,5 s; по-бавно (TONES_DELAY_MS=3000), докато върви изтеглянето, за да не натоварваме стария сайт */
const DELAY_MS = Number(process.env.TONES_DELAY_MS ?? 1500);
/** Материали без цвят за избор (подложки, профили, инструменти) */
const SKIP: Material[] = ["underlay", "profile", "tool"];
/** Над това разсейване на цвета снимката не е близък план на дъската */
const MAX_SPREAD = 48;
/**
 * Разлика в светлината между 9-те квадрата (3×3) на цялата снимка. При близък план на дъската е 1–7,
 * при снимка на стая (стена, под, мебели) — 11–20 (проверено на образци). От 10 нагоре → поглед от AI.
 */
const MAX_CELL_RANGE = 10;

async function cellRange(file: string): Promise<number> {
  const { data, info } = await sharp(file).removeAlpha().resize(90, 90, { fit: "fill" }).raw().toBuffer({ resolveWithObject: true });
  const Ls: number[] = [];
  for (let cy = 0; cy < 3; cy++)
    for (let cx = 0; cx < 3; cx++) {
      let r = 0, g = 0, b = 0, n = 0;
      for (let y = cy * 30; y < cy * 30 + 30; y++)
        for (let x = cx * 30; x < cx * 30 + 30; x++) {
          const i = (y * info.width + x) * 3;
          r += data[i];
          g += data[i + 1];
          b += data[i + 2];
          n++;
        }
      Ls.push(rgbToLab(r / n, g / n, b / n).L);
    }
  return Math.max(...Ls) - Math.min(...Ls);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  mkdirSync(CACHE, { recursive: true });
  const series = (JSON.parse(readFileSync(path.join(ROOT, "data/catalog.json"), "utf8")) as { series: Series[] }).series;
  const targets = series
    .filter((s) => RICH_SECTIONS.includes(s.sectionId) && !SKIP.includes(s.characteristics.material?.value as Material))
    .flatMap((s) => s.variants.map((v) => ({ series: s.name, v })))
    .filter((t) => t.v.images[0]);

  const outFile = path.join(ROOT, "data/enrichment/tones.json");
  const tones: Record<string, { tone: string; confident: boolean; note: string }> = existsSync(outFile)
    ? JSON.parse(readFileSync(outFile, "utf8"))
    : {};
  const toCheck: { id: string; series: string; name: string; image: string; measured: string; why: string }[] = [];
  let downloaded = 0;
  let lastNet = 0;

  for (const [i, { series: sName, v }] of targets.entries()) {
    // вече решено с поглед (AI или собственика) — не се мери отново
    if (tones[v.id]?.note.startsWith("AI по снимката")) continue;
    const file = path.join(CACHE, `${v.id}.webp`);
    if (!existsSync(file)) {
      const wait = lastNet + DELAY_MS - Date.now();
      if (wait > 0) await sleep(wait);
      lastNet = Date.now();
      const res = await fetch(v.images[0], { headers: { "User-Agent": "m2-website-dev (local catalog build)" } });
      if (!res.ok) {
        console.warn(`\n${v.id}: снимката не се свали (${res.status})`);
        continue;
      }
      writeFileSync(file, Buffer.from(await res.arrayBuffer()));
      downloaded++;
    }
    const img = sharp(file);
    const { width = 0, height = 0 } = await img.metadata();
    if (!width || !height) continue;
    // средата на снимката (60%), без рамки и фон
    const region = { left: Math.round(width * 0.2), top: Math.round(height * 0.2), width: Math.round(width * 0.6), height: Math.round(height * 0.6) };
    const stats = await sharp(file).extract(region).removeAlpha().stats();
    const [r, g, b] = stats.channels.map((c) => c.mean);
    const spread = Math.max(...stats.channels.map((c) => c.stdev));
    const t = toneFromRgb(r, g, b);
    const cells = await cellRange(file);
    const isSwatch = spread <= MAX_SPREAD && cells < MAX_CELL_RANGE;
    const confident = t.confident && isSwatch;
    const measured = `L ${t.L} · C ${t.C} · разсейване ${Math.round(spread)} · квадрати ${Math.round(cells)}${t.offHue ? " · цвят извън тоновете" : ""}`;
    tones[v.id] = { tone: t.tone, confident, note: `измерено по снимката (${measured})` };
    if (!confident) {
      toCheck.push({
        id: v.id,
        series: sName,
        name: v.name,
        image: file,
        measured: `${t.tone} — ${measured}`,
        why: t.offHue ? "цвят извън тоновете (червен, зелен, син…)" : isSwatch ? "на границата между два тона" : "снимката не е близък план на дъската",
      });
    }
    process.stdout.write(`\rТон ${i + 1}/${targets.length}  (свалени: ${downloaded})   `);
  }
  writeFileSync(outFile, JSON.stringify(tones, null, 1) + "\n");
  // вече погледнатите от AI не се мерят отново: техните редове се пазят, а новите ги заменят по id
  const checkFile = path.join(ROOT, "data/enrichment/tones-to-check.json");
  const fresh = new Set(toCheck.map((x) => x.id));
  const kept = (existsSync(checkFile) ? (JSON.parse(readFileSync(checkFile, "utf8")) as typeof toCheck) : []).filter((x) => !fresh.has(x.id));
  writeFileSync(checkFile, JSON.stringify([...kept, ...toCheck], null, 1) + "\n");
  const count: Record<string, number> = {};
  Object.values(tones).forEach((x) => (count[x.tone] = (count[x.tone] ?? 0) + 1));
  console.log(`\nВарианти: ${targets.length}; с тон: ${Object.keys(tones).length}; за поглед: ${toCheck.length}`, count);
}

main();
