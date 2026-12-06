/**
 * Търси снимки с надпис и „кръгчета“ на цветовете (колажите от стария сайт: името на серията долу вляво и
 * мострите вдясно) — правило 6 (преглед r4). Сайтът трябва да върви (`npm run dev`): снимките се четат през
 * /_next/image. Само намира кандидати; решението кои влизат в data/review/photo-skip.json е след преглед на око.
 *
 *   node scripts/review-photo-captions.mjs [адрес]   → data/review/photo-captions-report.json
 *
 * Признак: квадратна снимка и бели букви на реда на 95–97 % от височината в лявата половина (надписът) —
 * поне 12 къси бели участъка; кръгчетата дават много къси бели участъци във вертикала на 90–96 % от ширината.
 * Проверено на око: 0 грешки в 66 снимки; при плочките грешките са само под прага (мозайка с бели фуги).
 */
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const require = createRequire(path.join(ROOT, "package.json"));
const sharp = require("sharp");
const base = process.argv[2] ?? "http://localhost:3000";
const { series } = JSON.parse(readFileSync(path.join(ROOT, "data/catalog.json"), "utf8"));

async function score(url) {
  const r = await fetch(`${base}/_next/image?url=${encodeURIComponent(url)}&w=640&q=75`);
  if (!r.ok) return { err: r.status };
  const { data, info } = await sharp(Buffer.from(await r.arrayBuffer())).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H, channels: C } = info;
  const white = (x, y) => {
    const i = (y * W + x) * C;
    const lo = Math.min(data[i], data[i + 1], data[i + 2]);
    return lo > 225 && Math.max(data[i], data[i + 1], data[i + 2]) - lo < 25;
  };
  let chips = 0;
  for (const fx of [0.9, 0.91, 0.92, 0.93, 0.94, 0.95, 0.96]) {
    const x = Math.round(fx * W);
    let runs = 0, len = 0;
    for (let y = Math.round(H * 0.05); y < H * 0.95; y++) {
      if (white(x, y)) len++;
      else { if (len >= 1 && len <= H * 0.025) runs++; len = 0; }
    }
    chips = Math.max(chips, runs);
  }
  let caption = 0;
  for (const fy of [0.945, 0.95, 0.955, 0.96, 0.965]) {
    const y = Math.round(fy * H);
    let runs = 0, len = 0;
    for (let x = Math.round(W * 0.01); x < W * 0.45; x++) {
      if (white(x, y)) len++;
      else { if (len >= 1 && len <= 6) runs++; len = 0; }
    }
    caption = Math.max(caption, runs);
  }
  return { chips, caption, likely: W === H && caption >= 12 };
}

const urls = [...new Set(series.flatMap((s) => s.variants.flatMap((v) => v.images)))];
const found = [];
let done = 0;
async function worker() {
  while (urls.length) {
    const url = urls.pop();
    const result = await score(url).catch((e) => ({ err: String(e) }));
    if (result.likely) found.push({ file: url.slice(url.lastIndexOf("/") + 1), url, ...result });
    if (++done % 200 === 0) console.log(done);
  }
}
await Promise.all([worker(), worker(), worker(), worker()]);
writeFileSync(path.join(ROOT, "data/review/photo-captions-report.json"), JSON.stringify(found, null, 1) + "\n");
console.log(`проверени ${done}, вероятни колажи с надпис: ${found.length} → data/review/photo-captions-report.json`);
