/**
 * Сравнение „преди и след“ на рендерите от eval-detect.mjs (--render --rooms): за всяка снимка и примерна стая
 * двете картинки една до друга.
 *
 *   node scripts/visualizer/eval-sheet.mjs <етикет преди> <етикет след> [име на изхода]
 *
 * Чете D:/dev-cache/viz-eval/<етикет>/*-render.png, пише screenshots/polish-r6/vizualizator/<име>-<снимка>.jpg.
 */
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import sharp from "sharp";

const [before, after, name = "predi-sled"] = process.argv.slice(2);
const A = `D:/dev-cache/viz-eval/${before}`, B = `D:/dev-cache/viz-eval/${after}`;
const OUT = "screenshots/polish-r6/vizualizator";
mkdirSync(OUT, { recursive: true });
const W = 900;
for (const file of readdirSync(A).filter((f) => f.endsWith("-render.png")).sort()) {
  if (!existsSync(`${B}/${file}`)) continue;
  const meta = await sharp(`${A}/${file}`).metadata();
  const h = Math.round((W * meta.height) / meta.width);
  const left = await sharp(`${A}/${file}`).resize(W, h).png().toBuffer();
  const right = await sharp(`${B}/${file}`).resize(W, h).png().toBuffer();
  const out = `${OUT}/${name}-${file.replace("-render.png", "")}.jpg`;
  await sharp({ create: { width: W * 2 + 8, height: h, channels: 3, background: "#222" } }).composite([{ input: left, left: 0, top: 0 }, { input: right, left: W + 8, top: 0 }]).jpeg({ quality: 88 }).toFile(out);
  console.log(out);
}
