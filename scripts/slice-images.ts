/**
 * Нарязва снимките от одобрения макет (_start/images/) на отделни оптимизирани файлове в public/img/.
 * Снимките са ВРЕМЕННИ — сменят се, когато дойдат истинските (DECISIONS.md).
 *
 *   npm run images
 *
 * Спрайтове от макета (_start/README.md):
 *   planks-sprite-3x3.jpg       9 дъски 3×3 (2400×2400)      → img/planks/plank-1…9.webp  (800×800)
 *                                                            → img/planks/swatch-1…9.webp (кръгчетата за цвят)
 *   categories-sprite-5x1.jpg   5 раздела в ред (4000×1000)  → img/sections/<раздел>.webp (800×1000)
 *   room-floors-sprite-1x5.jpg  една стая с 5 пода (1400×4665) → img/room-floors/room-1…5.webp (1400×933)
 *   hero.jpg, dollhouse.jpg     цели                          → img/hero.webp, img/dollhouse.webp
 *
 * Кръгчетата за цвят: макетът показва 200×200 px от средата на клетката (background-size 1200%), но дъските
 * са по диагонал и в кръгчето влиза бял фон. Затова тук квадратът се търси автоматично: около центъра на
 * дървото в клетката, възможно най-голям (до 200 px), изцяло върху дървото (findSwatch).
 */
import { mkdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = process.cwd();
const SRC = path.join(ROOT, "_start", "images");
const OUT = path.join(ROOT, "public", "img");
const QUALITY = 82;

type Job = { src: string; out: string; crop?: { left: number; top: number; width: number; height: number } };

const jobs: Job[] = [];

// Цели снимки
jobs.push({ src: "hero.jpg", out: "hero.webp" });
jobs.push({ src: "dollhouse.jpg", out: "dollhouse.webp" });

// 9 дъски, 3×3, отляво надясно и отгоре надолу
for (let row = 0; row < 3; row++) {
  for (let col = 0; col < 3; col++) {
    const n = row * 3 + col + 1;
    jobs.push({ src: "planks-sprite-3x3.jpg", out: `planks/plank-${n}.webp`, crop: { left: col * 800, top: row * 800, width: 800, height: 800 } });
  }
}

// 5 раздела в реда на спрайта: подове, стени, врати, баня, навън
(["floors", "walls", "doors", "bath", "outdoor"] as const).forEach((id, i) => {
  jobs.push({ src: "categories-sprite-5x1.jpg", out: `sections/${id}.webp`, crop: { left: i * 800, top: 0, width: 800, height: 1000 } });
});

// Една стая с 5 различни пода, една под друга (4665 / 5 = 933)
for (let i = 0; i < 5; i++) {
  jobs.push({ src: "room-floors-sprite-1x5.jpg", out: `room-floors/room-${i + 1}.webp`, crop: { left: 0, top: i * 933, width: 1400, height: 933 } });
}

/** Най-големият квадрат (до 200 px) около центъра на дървото в клетката, без бял фон в него. */
async function findSwatch(cellLeft: number, cellTop: number) {
  const { data, info } = await sharp(path.join(SRC, "planks-sprite-3x3.jpg"))
    .extract({ left: cellLeft, top: cellTop, width: 800, height: 800 })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const ch = info.channels;
  const isWood = (x: number, y: number) => {
    const i = (y * 800 + x) * ch;
    return Math.min(data[i], data[i + 1], data[i + 2]) < 245; // фонът е чисто бял (~255), а най-светлото дърво е под 245
  };
  let sx = 0, sy = 0, n = 0;
  for (let y = 0; y < 800; y += 2) for (let x = 0; x < 800; x += 2) if (isWood(x, y)) { sx += x; sy += y; n++; }
  const cx = Math.round(sx / n), cy = Math.round(sy / n);
  for (let size = 200; size >= 40; size -= 4) {
    const h = size / 2;
    let ok = true;
    for (let y = cy - h; y < cy + h && ok; y += 2) for (let x = cx - h; x < cx + h; x += 2) if (!isWood(x, y)) { ok = false; break; }
    if (ok) return { left: cellLeft + cx - h, top: cellTop + cy - h, width: size, height: size };
  }
  throw new Error(`Няма чист квадрат дърво в клетката ${cellLeft},${cellTop}`);
}

async function main() {
  for (let row = 0; row < 3; row++)
    for (let col = 0; col < 3; col++)
      jobs.push({ src: "planks-sprite-3x3.jpg", out: `planks/swatch-${row * 3 + col + 1}.webp`, crop: await findSwatch(col * 800, row * 800) });

  let total = 0;
  for (const job of jobs) {
    const outPath = path.join(OUT, job.out);
    await mkdir(path.dirname(outPath), { recursive: true });
    let img = sharp(path.join(SRC, job.src));
    if (job.crop) img = img.extract(job.crop);
    await img.webp({ quality: QUALITY, effort: 6 }).toFile(outPath);
    const { size } = await stat(outPath);
    total += size;
    const meta = await sharp(outPath).metadata();
    console.log(`${job.out.padEnd(28)} ${meta.width}×${meta.height}  ${(size / 1024).toFixed(0)} KB`);
  }
  console.log(`\n${jobs.length} файла, общо ${(total / 1024).toFixed(0)} KB → public/img/`);

  // next/image пази оптимизираните снимки по адрес; при същите имена би показал старите.
  for (const dir of [".next/cache/images", ".next/dev/cache/images"]) {
    await rm(path.join(ROOT, dir), { recursive: true, force: true });
  }
  console.log("Кешът на снимките на Next.js е изчистен.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
