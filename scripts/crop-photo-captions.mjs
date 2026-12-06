/**
 * Изрязва надписите от снимките на плочките (преглед r5, правило 6) по data/review/photo-crops.json:
 * за всеки оригинален адрес — квадрат от чистата част на снимката (без увеличаване и без разтягане) →
 * public/img/crops/<същото име>.webp. Каталогът сочи към копието при `npm run catalog` (scripts/build-catalog.ts).
 *
 *   node scripts/crop-photo-captions.mjs [--force]
 *
 * Оригиналите се четат от кеша D:\dev-cache\product-images (иначе се изтеглят от стария сайт и се пазят там).
 * Връщане на оригинал: махнете реда от photo-crops.json и пуснете `npm run catalog`.
 */
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const require = createRequire(path.join(ROOT, "package.json"));
const sharp = require("sharp");
const CACHE = "D:/dev-cache/product-images";
const force = process.argv.includes("--force");
const { crops } = JSON.parse(readFileSync(path.join(ROOT, "data/review/photo-crops.json"), "utf8"));
mkdirSync(path.join(ROOT, "public/img/crops"), { recursive: true });
mkdirSync(CACHE, { recursive: true });

let made = 0, skipped = 0;
for (const [url, { file, box }] of Object.entries(crops)) {
  const out = path.join(ROOT, "public", file);
  if (!force && existsSync(out)) { skipped++; continue; }
  const cached = path.join(CACHE, url.slice(url.lastIndexOf("/") + 1));
  if (!existsSync(cached)) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    writeFileSync(cached, Buffer.from(await r.arrayBuffer()));
    await new Promise((done) => setTimeout(done, 1500));
  }
  const { width, height } = await sharp(cached).metadata();
  if (box.left + box.width > width || box.top + box.height > height) throw new Error(`${url}: изрязването излиза извън снимката`);
  await sharp(cached).extract(box).webp({ quality: 86 }).toFile(out);
  made++;
}
console.log(`изрязани ${made}, вече готови ${skipped} → public/img/crops/`);
