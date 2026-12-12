/**
 * Повторяемо измерване с Lighthouse (мобилен профил) на продукционна версия.
 * Употреба: node scripts/perf-lighthouse.mjs <етикет> [брой пускания=5] [адрес=http://localhost:3100] [път…]
 *   преди това: NEXT_DIST_DIR=.next-prod npx next build && NEXT_DIST_DIR=.next-prod npx next start -p 3100
 * Пусканията се редуват по страници (страница 1, 2, 3 …, после пак), за да не се натрупва шумът на машината върху
 * една страница. Записва screenshots/performance/<етикет>.json и печата таблица с медианите.
 * Lighthouse е в D:\dev-cache\tools\lh (не е глобален, CLAUDE.md правило 8).
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

process.env.TEMP = process.env.TMP = "D:/dev-cache/tmp";
const LH = "D:/dev-cache/tools/lh/node_modules/lighthouse/cli/index.js";
const [label = "run", runsArg = "5", base = "http://localhost:3100", ...given] = process.argv.slice(2);
const runs = Number.parseInt(runsArg, 10) || 5;
const pages = given.length
  ? given
  : [
      "/podove/lvt-spc-nastilki/berry-alloc-zenn-55",
      "/vrati/interiorni-vrati/vrata-deco-dre",
      "/banya/sanitaren-fayans/promo-komplekt-roca-cala-smesitel-za-vgrazhdane-cala-higienen-dush-be-fresh-darzhach-cheren-mat",
      "/",
      "/kontakti",
    ];

const out = path.join("screenshots", "performance");
mkdirSync(out, { recursive: true });
const tmp = path.join(process.env.TEMP, `lh-${label}.json`);
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const results = Object.fromEntries(pages.map((p) => [p, []]));

for (let i = 0; i < runs; i++) {
  for (const page of pages) {
    const r = spawnSync(process.execPath, [LH, `${base}${page}`, "--only-categories=performance", "--form-factor=mobile", "--quiet", "--chrome-flags=--headless=new", "--output=json", `--output-path=${tmp}`], { stdio: "ignore" });
    if (r.status !== 0) {
      console.log(`${page} #${i + 1}: Lighthouse не успя`);
      continue;
    }
    const lh = JSON.parse(readFileSync(tmp, "utf8"));
    const a = lh.audits;
    const row = {
      score: Math.round(lh.categories.performance.score * 100),
      fcp: Math.round(a["first-contentful-paint"].numericValue),
      lcp: Math.round(a["largest-contentful-paint"].numericValue),
      tbt: Math.round(a["total-blocking-time"].numericValue),
      cls: Number(a["cumulative-layout-shift"].numericValue.toFixed(3)),
      si: Math.round(a["speed-index"].numericValue),
      mainThread: Object.fromEntries((a["mainthread-work-breakdown"].details?.items ?? []).map((x) => [x.group, Math.round(x.duration)])),
      bootup: (a["bootup-time"].details?.items ?? []).slice(0, 6).map((x) => ({ url: x.url.replace(base, "").slice(0, 80), total: Math.round(x.total), scripting: Math.round(x.scripting) })),
      longTasks: (a["long-tasks"]?.details?.items ?? []).map((x) => ({ url: x.url.replace(base, "").slice(0, 80), start: Math.round(x.startTime), ms: Math.round(x.duration) })),
      lcpElement: a["largest-contentful-paint-element"]?.details?.items?.[0]?.items?.[0]?.node?.snippet?.slice(0, 160) ?? null,
      bytes: Math.round(a["total-byte-weight"].numericValue / 1024),
    };
    results[page].push(row);
    console.log(`${page.slice(0, 60).padEnd(60)} #${i + 1}  ${row.score}  LCP ${row.lcp}  TBT ${row.tbt}  CLS ${row.cls}`);
  }
}

writeFileSync(path.join(out, `${label}.json`), JSON.stringify({ label, base, at: new Date().toISOString(), runs, results }, null, 1));
console.log("\nстраница | точки по пускане | медиана | мин | LCP мед. | TBT мед. | CLS макс.");
for (const [page, rows] of Object.entries(results)) {
  if (!rows.length) continue;
  console.log(`${page.slice(0, 50)} | ${rows.map((r) => r.score).join(" ")} | ${median(rows.map((r) => r.score))} | ${Math.min(...rows.map((r) => r.score))} | ${median(rows.map((r) => r.lcp))} | ${median(rows.map((r) => r.tbt))} | ${Math.max(...rows.map((r) => r.cls))}`);
}
