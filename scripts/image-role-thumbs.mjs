/**
 * Малки копия (128 px) на продуктовите снимки за разпознаването „продукт / сцена“ (scripts/image-roles.ts).
 * Чете оригинала от кешовете на D:, иначе го тегли от стария сайт: най-много една заявка на 1,5 s.
 * Пази само малкото копие (D: е почти пълен): D:/dev-cache/image-role-thumbs/<файл>.webp
 * Продължава оттам, докъдето е стигнал. Ред: първите две снимки на водещия вариант на всяка серия, после останалите.
 *
 *   node --use-system-ca scripts/image-role-thumbs.mjs [--no-fetch]
 */
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

export const THUMBS = "D:/dev-cache/image-role-thumbs";
const CACHES = ["D:/dev-cache/product-images", "D:/dev-cache/door-images"];
const noFetch = process.argv.includes("--no-fetch");
mkdirSync(THUMBS, { recursive: true });

const { series } = JSON.parse(readFileSync("data/catalog.json", "utf8"));
const lead = [], firsts = [], rest = [];
const bathLast = (a, b) => Number(a.sectionId === "bath") - Number(b.sectionId === "bath");
for (const s of [...series].sort(bathLast)) {
  const card = s.variants.find((v) => v.images.length);
  if (card) lead.push(...card.images.slice(0, 2));
  for (const v of s.variants) { if (v.images[0]) firsts.push(v.images[0]); rest.push(...v.images.slice(1)); }
}
const urls = [...new Set([...lead, ...firsts, ...rest])];
const name = (u) => u.split("/").pop();
const thumb = (u) => path.join(THUMBS, name(u).replace(/\.\w+$/, "") + ".webp");
const local = (u) => u.startsWith("/") ? path.join("public", u) : CACHES.map((d) => path.join(d, name(u))).find(existsSync);
const todo = urls.filter((u) => !existsSync(thumb(u)));
console.log(`снимки: ${urls.length}, без малко копие: ${todo.length}`);
let done = 0, failed = 0, fetched = 0;
for (const u of todo) {
  if (existsSync(thumb(u))) continue;
  try {
    let input = local(u);
    if (!input) {
      if (noFetch || !/^https:\/\/m2-bg\.com\/img\//.test(u)) continue;
      await new Promise((r) => setTimeout(r, 1500));
      const res = await fetch(u, { headers: { "User-Agent": "m2-website-dev (image roles)" } });
      if (!res.ok) { failed++; continue; }
      input = Buffer.from(await res.arrayBuffer());
      fetched++;
    }
    await sharp(input).resize(128, 128, { fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).webp({ quality: 92 }).toFile(thumb(u));
  } catch { failed++; }
  if (++done % 200 === 0) console.log(`${done}/${todo.length} (изтеглени ${fetched}, неуспешни ${failed})`);
}
console.log(`готово: ${done}, изтеглени ${fetched}, неуспешни ${failed}`);
