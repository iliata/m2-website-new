/**
 * Сваля снимките на продуктите, които проверката за визуализатора трябва да види (scripts/visualizer/tryable.ts).
 * Най-много една заявка на 1,5 s към m2-bg.com; всичко отива в D:/dev-cache/product-images/ (извън проекта).
 *
 *   node --use-system-ca scripts/visualizer/fetch-images.mjs
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const CACHE = "D:/dev-cache/product-images";
const OTHER = ["D:/dev-cache/door-images"];
export const FIXTURE_CATEGORIES = ["cat-348", "cat-347", "cat-338", "cat-342", "cat-337", "cat-343"];
mkdirSync(CACHE, { recursive: true });

const { series } = JSON.parse(readFileSync("data/catalog.json", "utf8"));
const cats = JSON.parse(readFileSync("data/categories.json", "utf8"));
const byId = new Map(cats.map((c) => [c.id, c]));
const root = (id) => { let c = byId.get(id); while (c?.parentId) c = byId.get(c.parentId); return c?.id; };

const first = [], rest = [];
for (const s of series) {
  const r = root(s.categoryId);
  const fixture = FIXTURE_CATEGORIES.includes(s.categoryId);
  if (!(r === "cat-106" || r === "cat-62" || r === "cat-70" || fixture)) continue;
  for (const v of s.variants) {
    if (v.images[0]) first.push(v.images[0]);
    if (r === "cat-106") rest.push(...v.images.slice(1, 4));
    else if (r === "cat-62") rest.push(...v.images.slice(1, 3));
  }
}
const urls = [...new Set([...first, ...rest])].filter((u) => /^https:\/\/m2-bg\.com\/img\//.test(u));
const file = (u) => u.split("/").pop();
const have = (u) => existsSync(path.join(CACHE, file(u))) || OTHER.some((d) => existsSync(path.join(d, file(u))));
const todo = urls.filter((u) => !have(u));
console.log(`снимки: ${urls.length}, липсват: ${todo.length}`);
let done = 0, failed = 0;
for (const u of todo) {
  await new Promise((r) => setTimeout(r, 1500));
  try {
    const res = await fetch(u, { headers: { "User-Agent": "m2-website-dev (visualizer check)" } });
    if (!res.ok) { failed++; continue; }
    writeFileSync(path.join(CACHE, file(u)), Buffer.from(await res.arrayBuffer()));
  } catch { failed++; }
  if (++done % 100 === 0) console.log(`${done}/${todo.length} (неуспешни ${failed})`);
}
console.log(`готово: ${done}, неуспешни ${failed}`);
