/**
 * Страницата за сравнение на пилота, самостоятелна (без сборка на сайта): за всяка снимка — категорията, оригиналът
 * от m2-bg.com и готовите размери, с размера на всеки файл; q75 и q80 за 5-те декора. Копира готовите файлове до
 * страницата и записва <out>/index.html (извън git). Оригиналите се зареждат от m2-bg.com (трябва интернет).
 *   node scripts/images/pilot-report.mjs [pilot.json] [адрес на сайта за връзките] [out=D:/dev-cache/image-mirror/pilot-compare]
 * Същата папка може да се качи в R2 (кофата m2-images, под pilot/) и да се отвори през r2.dev.
 */
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const PILOT = process.argv[2] || "D:/dev-cache/image-mirror/pilot.json";
const ORIGIN = (process.argv[3] || "").replace(/\/+$/, "");
const OUT = process.argv[4] || "D:/dev-cache/image-mirror/pilot-compare";
const STORE = process.env.M2_MIRROR_STORE || "E:/m2-image-mirror";
const manifest = JSON.parse(readFileSync("D:/dev-cache/image-mirror/manifest.json", "utf8")).entries;
const { items } = JSON.parse(readFileSync(PILOT, "utf8"));
const base = "img";
const kb = (b) => `${(b / 1024).toFixed(b < 10240 ? 1 : 0)} KB`;
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const sections = { floors: "Подове", walls: "Стени", bath: "Баня", outdoor: "Навън", doors: "Врати", pro: "За професионалисти", blog: "Блог", visualizer: "Визуализатор" };
const roles = { product: "мостра / изделие", scene: "в стая", unknown: "неизвестно" };

let sumOrig = 0;
const sumVar = { w320: 0, w640: 0, w1200: 0 };
let q75of5 = 0;
let q80of5 = 0;
const rows = items.map((item) => {
  const e = manifest[item.url];
  const name = item.url.split("/").pop();
  sumOrig += e.bytes;
  for (const k of Object.keys(sumVar)) sumVar[k] += e.variants[k].bytes;
  if (e.variants.w1200q80) {
    q75of5 += e.variants.w1200.bytes;
    q80of5 += e.variants.w1200q80.bytes;
  }
  const cell = (suffix, label) => {
    const v = e.variants[suffix];
    const src = `${base}/${name}/${suffix}.webp`;
    mkdirSync(path.join(OUT, base, name), { recursive: true });
    copyFileSync(path.join(STORE, v.path), path.join(OUT, src));
    return `<figure><a href="${src}" target="_blank"><img src="${src}" loading="lazy" alt=""></a><figcaption><b>${label}</b><br>${v.width}×${v.height} · ${kb(v.bytes)}<br><span>−${Math.round((1 - v.bytes / e.bytes) * 100)}%</span></figcaption></figure>`;
  };
  const link = (href, text) => (href ? `<a href="${ORIGIN}${href}" target="_blank">${esc(text)}</a>` : esc(text));
  return `<section>
  <h2>${esc(sections[item.section] ?? item.section)} · ${link(item.categoryHref, item.category)}</h2>
  <p>${link(item.seriesHref, item.series)} · снимка: ${esc(roles[item.role] ?? item.role)}${item.q80 ? " · <b>q75 и q80 за сравнение</b>" : ""}</p>
  <div class="row">
    <figure><a href="${item.url}" target="_blank"><img src="${item.url}" loading="lazy" alt=""></a><figcaption><b>Оригинал (m2-bg.com)</b><br>${e.width}×${e.height} · ${kb(e.bytes)}</figcaption></figure>
    ${cell("w1200", "1200 px q75 (продуктова страница)")}
    ${e.variants.w1200q80 ? cell("w1200q80", "1200 px q80") : ""}
    ${cell("w640", "640 px q75 (карта)")}
    ${cell("w320", "320 px q75 (миниатюра)")}
  </div>
</section>`;
});
const pct = (a, b) => `${Math.round((1 - a / b) * 100)}%`;
const summary = {
  images: items.length,
  originalKB: Math.round(sumOrig / 1024),
  w1200KB: Math.round(sumVar.w1200 / 1024),
  w640KB: Math.round(sumVar.w640 / 1024),
  w320KB: Math.round(sumVar.w320 / 1024),
  savings: { w1200: pct(sumVar.w1200, sumOrig), w640: pct(sumVar.w640, sumOrig), w320: pct(sumVar.w320, sumOrig) },
  q80vsq75: { q75KB: Math.round(q75of5 / 1024), q80KB: Math.round(q80of5 / 1024), q80Larger: `${Math.round((q80of5 / q75of5 - 1) * 100)}%` },
};
const html = `<!doctype html>
<html lang="bg"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>Пилот: снимките от m2-bg.com → оптимизирани</title>
<style>
body{font:15px/1.5 system-ui,sans-serif;margin:24px;color:#222;background:#faf8f5}
h1{font-size:24px;margin:0 0 8px}h2{font-size:17px;margin:0}section{background:#fff;border-radius:12px;padding:16px;margin:16px 0}
.row{display:flex;gap:12px;flex-wrap:wrap;align-items:flex-start;margin-top:10px}
figure{margin:0;width:220px}figure img{width:220px;height:220px;object-fit:contain;background:#eee;border-radius:8px;display:block}
figcaption{font-size:13px;margin-top:4px}figcaption span{color:#2a7a2a}table{border-collapse:collapse}td,th{padding:4px 10px;border-bottom:1px solid #ddd;text-align:right}
td:first-child,th:first-child{text-align:left}.note{max-width:900px}
</style></head><body>
<h1>Пилот на огледалото на снимките</h1>
<p class="note">${items.length} снимки: по една от всяка подкатегория (вратите — 5, без Barański), една от блога и една от визуалните
инструменти. Настройки: WebP, качество 75, ширини 320 / 640 / 1200 px, без увеличаване (снимка, по-тясна от размера, остава
в своята ширина), метаданните се махат. За 5 близки снимки на декор от подовете има и 1200 px с качество 80.
Самостоятелна страница: готовите файлове са до нея, оригиналите се зареждат от m2-bg.com (трябва интернет).
Връзките към продуктите водят към пробния сайт, който още показва оригиналите. Всяка снимка се отваря в пълен размер с клик.</p>
<table><tr><th></th><th>Общо</th><th>Спестено</th></tr>
<tr><td>Оригинали</td><td>${summary.originalKB} KB</td><td></td></tr>
<tr><td>1200 px q75</td><td>${summary.w1200KB} KB</td><td>${summary.savings.w1200}</td></tr>
<tr><td>640 px q75</td><td>${summary.w640KB} KB</td><td>${summary.savings.w640}</td></tr>
<tr><td>320 px q75</td><td>${summary.w320KB} KB</td><td>${summary.savings.w320}</td></tr>
<tr><td>5 декора: 1200 q75 → q80</td><td>${summary.q80vsq75.q75KB} → ${summary.q80vsq75.q80KB} KB</td><td>q80 е с ${summary.q80vsq75.q80Larger} по-голям</td></tr>
</table>
${rows.join("\n")}
</body></html>`;
mkdirSync(OUT, { recursive: true });
writeFileSync(path.join(OUT, "index.html"), html);
console.error(`${path.join(OUT, "index.html")}`);
console.log(JSON.stringify(summary, null, 1));
