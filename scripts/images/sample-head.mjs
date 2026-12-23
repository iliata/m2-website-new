/**
 * Фаза 1 на огледалото: HEAD заявки към случайна извадка от urls.json, за да се прецени общият размер.
 * Най-много 2 заявки наведнъж, пауза между тях, ясен User-Agent, спира при поредица от грешки.
 *   node scripts/images/sample-head.mjs [брой=300] [папка=D:/dev-cache/image-mirror]
 * Изход: <папка>/sample-head.json и обобщение в конзолата.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const N = Number(process.argv[2] || 300);
const DIR = process.argv[3] || "D:/dev-cache/image-mirror";
const UA = "M2-website-image-mirror/1.0 (owner-authorised migration of m2-bg.com images; 2 concurrent max)";
const CONCURRENCY = 2;
const DELAY_MS = 400;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// възпроизводима извадка (mulberry32, семе 20261214)
let seed = 20261214;
const rand = () => {
  seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const all = JSON.parse(readFileSync(join(DIR, "urls.json"), "utf8"));
const pool = [...all];
for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
const sample = pool.slice(0, N);

const results = [];
let failStreak = 0;
let next = 0;
async function worker() {
  while (next < sample.length) {
    const entry = sample[next++];
    let row;
    try {
      const res = await fetch(entry.url, { method: "HEAD", headers: { "User-Agent": UA }, redirect: "manual", signal: AbortSignal.timeout(20000) });
      row = { url: entry.url, status: res.status, bytes: Number(res.headers.get("content-length")) || null, type: res.headers.get("content-type"), kinds: [...new Set(entry.uses.map((u) => u.kind))], sections: [...new Set(entry.uses.map((u) => u.sectionId).filter(Boolean))] };
      if (res.status === 429 || res.status >= 500) {
        failStreak++;
        const wait = Number(res.headers.get("retry-after")) || 10;
        console.error(`${res.status} — пауза ${wait} s`);
        await sleep(wait * 1000);
      } else failStreak = 0;
    } catch (error) {
      row = { url: entry.url, status: 0, error: String(error?.cause?.code ?? error?.message ?? error) };
      failStreak++;
    }
    results.push(row);
    if (failStreak >= 10) throw new Error("10 поредни грешки — спирам");
    if (results.length % 50 === 0) console.error(`${results.length}/${sample.length}`);
    await sleep(DELAY_MS);
  }
}
const started = Date.now();
await Promise.all(Array.from({ length: CONCURRENCY }, worker));
writeFileSync(join(DIR, "sample-head.json"), JSON.stringify(results, null, 1));

const ok = results.filter((r) => r.status === 200 && r.bytes);
const sizes = ok.map((r) => r.bytes).sort((a, b) => a - b);
const mean = sizes.reduce((a, b) => a + b, 0) / sizes.length;
const sd = Math.sqrt(sizes.reduce((a, b) => a + (b - mean) ** 2, 0) / (sizes.length - 1));
const se = sd / Math.sqrt(sizes.length);
const q = (p) => sizes[Math.min(sizes.length - 1, Math.floor(p * sizes.length))];
const statuses = {};
for (const r of results) statuses[r.status] = (statuses[r.status] ?? 0) + 1;
const types = {};
for (const r of ok) types[r.type] = (types[r.type] ?? 0) + 1;
const okShare = ok.length / results.length;
const total = all.length;
const mb = (b) => Math.round(b / 1048576);
console.log(JSON.stringify({
  sampled: results.length, seconds: Math.round((Date.now() - started) / 1000), statuses, types,
  bytes: { mean: Math.round(mean), median: q(0.5), p10: q(0.1), p90: q(0.9), max: sizes.at(-1) },
  estimate: {
    urls: total, reachableShare: Number(okShare.toFixed(3)),
    totalMB: mb(mean * total * okShare),
    range95MB: [mb((mean - 1.96 * se) * total * okShare), mb((mean + 1.96 * se) * total * okShare)],
  },
}, null, 1));
