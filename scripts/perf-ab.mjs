/**
 * A/B измерване с Lighthouse (мобилен профил, същите настройки като scripts/perf-lighthouse.mjs и PERFORMANCE.md):
 * две продукционни версии една до друга, пусканията се редуват (A, B, после B, A в следващия кръг), за да не попадне
 * шумът на машината само върху едната версия. Преди всяко пускане се записва натоварването на процесора.
 *
 * Употреба: node scripts/perf-ab.mjs <етикет> <брой кръгове> <адрес A> <адрес B> <път…>
 *   node scripts/perf-ab.mjs spec-card 7 http://localhost:3100 http://localhost:3101 /podove/... /vrati/... /banya/...
 * Пише reports/performance/<етикет>.json (папката е извън git) и печата медиана, минимум и максимум.
 * Lighthouse е в D:\dev-cache\tools\lh (не е глобален, CLAUDE.md правило 8).
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

process.env.TEMP = process.env.TMP = "D:/dev-cache/tmp";
const LH = "D:/dev-cache/tools/lh/node_modules/lighthouse/cli/index.js";
const [label = "ab", roundsArg = "7", baseA, baseB, ...pages] = process.argv.slice(2);
if (!baseA || !baseB || !pages.length) throw new Error("Употреба: node scripts/perf-ab.mjs <етикет> <кръгове> <адрес A> <адрес B> <път…>");
const rounds = Number.parseInt(roundsArg, 10) || 7;
const tmp = path.join(process.env.TEMP, `lh-ab-${label}.json`);

/** натоварване на процесора в % (Windows), преди пускането */
function cpuLoad() {
  const r = spawnSync("powershell", ["-NoProfile", "-Command", "(Get-CimInstance Win32_Processor | Measure-Object -Property LoadPercentage -Average).Average"], { encoding: "utf8" });
  return Number.parseFloat(r.stdout) || null;
}

function lighthouse(url) {
  const r = spawnSync(process.execPath, [LH, url, "--only-categories=performance", "--form-factor=mobile", "--quiet", "--chrome-flags=--headless=new", "--output=json", `--output-path=${tmp}`], { stdio: "ignore" });
  if (r.status !== 0) return null;
  const lh = JSON.parse(readFileSync(tmp, "utf8"));
  const a = lh.audits;
  return {
    score: Math.round(lh.categories.performance.score * 100),
    lcp: Math.round(a["largest-contentful-paint"].numericValue),
    tbt: Math.round(a["total-blocking-time"].numericValue),
    cls: Number(a["cumulative-layout-shift"].numericValue.toFixed(3)),
    longTasks: (a["long-tasks"]?.details?.items ?? []).map((x) => Math.round(x.duration)),
    mainThread: Object.fromEntries((a["mainthread-work-breakdown"].details?.items ?? []).map((x) => [x.group, Math.round(x.duration)])),
    bytes: Math.round(a["total-byte-weight"].numericValue / 1024),
  };
}

const results = Object.fromEntries(pages.map((p) => [p, { A: [], B: [] }]));
for (let i = 0; i < rounds; i++) {
  for (const page of pages) {
    const order = i % 2 === 0 ? ["A", "B"] : ["B", "A"];
    for (const side of order) {
      const load = cpuLoad();
      const row = lighthouse(`${side === "A" ? baseA : baseB}${page}`);
      if (!row) { console.log(`${page} ${side} #${i + 1}: Lighthouse не успя`); continue; }
      results[page][side].push({ ...row, cpuBefore: load });
      console.log(`${page.slice(0, 50).padEnd(50)} ${side} #${i + 1}  ${row.score}  LCP ${row.lcp}  TBT ${row.tbt}  CPU ${load}%`);
    }
  }
}

const out = path.join("reports", "performance");
mkdirSync(out, { recursive: true });
writeFileSync(path.join(out, `${label}.json`), JSON.stringify({ label, baseA, baseB, at: new Date().toISOString(), rounds, results }, null, 1));
const median = (xs) => { const s = [...xs].sort((a, b) => a - b); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2); };
const stat = (xs) => `${median(xs)} (${Math.min(...xs)}–${Math.max(...xs)})`;
console.log("\nстраница | версия | точки | LCP ms | TBT ms   — медиана (мин–макс)");
for (const page of pages) for (const side of ["A", "B"]) {
  const rows = results[page][side];
  if (!rows.length) continue;
  console.log(`${page} | ${side} | ${stat(rows.map((r) => r.score))} | ${stat(rows.map((r) => r.lcp))} | ${stat(rows.map((r) => r.tbt))}`);
}
