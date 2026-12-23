/**
 * Фаза 1 на огледалото: колко биха спестили преоразмеряването и прекодирането. Работи само върху вече изтеглени
 * оригинали от m2-bg.com (кешът D:/dev-cache/product-images), без мрежа. Нищо не записва освен отчета.
 *   node scripts/images/estimate-optimize.mjs [папка с оригинали] [брой=200]
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const DIR = process.argv[2] || "D:/dev-cache/product-images";
const N = Number(process.argv[3] || 200);
const files = readdirSync(DIR).filter((f) => /\.(webp|jpe?g|png)$/i.test(f));
const step = Math.max(1, Math.floor(files.length / N));
const pick = files.filter((_, i) => i % step === 0).slice(0, N);

const WIDTHS = [320, 640, 1200];
const VARIANTS = [
  ...WIDTHS.map((w) => ({ key: `webp${w}q75`, w, fmt: "webp", q: 75 })),
  { key: "webp1200q80", w: 1200, fmt: "webp", q: 80 },
  ...WIDTHS.map((w) => ({ key: `avif${w}q55`, w, fmt: "avif", q: 55 })),
];
const sum = { original: 0 };
const dims = {};
let count = 0;
for (const file of pick) {
  const input = readFileSync(join(DIR, file));
  const meta = await sharp(input).metadata();
  const dk = `${meta.width}x${meta.height}`;
  dims[dk] = (dims[dk] ?? 0) + 1;
  sum.original += input.length;
  for (const v of VARIANTS) {
    let img = sharp(input).rotate().resize({ width: v.w, withoutEnlargement: true });
    img = v.fmt === "webp" ? img.webp({ quality: v.q, effort: 5 }) : img.avif({ quality: v.q, effort: 4 });
    const out = await img.toBuffer();
    sum[v.key] = (sum[v.key] ?? 0) + out.length;
  }
  count++;
}
const kb = (b) => Math.round(b / count / 1024);
const avg = Object.fromEntries(Object.entries(sum).map(([k, v]) => [k, kb(v)]));
const topDims = Object.entries(dims).sort((a, b) => b[1] - a[1]).slice(0, 8);
const report = { files: count, avgKB: avg, topDims, setWebp: avg.webp320q75 + avg.webp640q75 + avg.webp1200q75, setAvif: avg.avif320q55 + avg.avif640q55 + avg.avif1200q55 };
writeFileSync("D:/dev-cache/image-mirror/estimate-optimize.json", JSON.stringify(report, null, 1));
console.log(JSON.stringify(report, null, 1));
