/**
 * Снимка на публичните страници за сравнение „преди → след“ (раздел „Съдържание“ на панела: без промяна за
 * посетителите, докато нищо не е публикувано).
 *
 *   node scripts/snapshot-public.mjs <адрес> <папка>
 *
 * Записва HTML на всяка страница без скриптовете и без имената на сглобените файлове (те се сменят при всяка
 * промяна на кода), sitemap.xml, robots.txt и отговорите на примерни стари адреси (статус и Location).
 * Сравнението е с `git diff --no-index <папка1> <папка2>`.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const base = (process.argv[2] ?? "http://localhost:3220").replace(/\/$/, "");
const out = process.argv[3] ?? "screenshots/public-snapshot";

const fixed = [
  "/", "/za-nas", "/uslugi", "/kontakti", "/shourum", "/blog", "/obshti-uslovia", "/politika-za-poveritelnost",
  "/stranitsi/raboti-s-nas", "/zapitvane", "/produkti", "/podove", "/steni", "/pomeshtenia", "/kategorii/promotsii",
  "/tarsene", "/za-profesionalisti",
];

function normalize(html) {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "")
    .replace(/<link\b[^>]*as="script"[^>]*>/g, "")
    .replace(/<link\b[^>]*rel="(?:modulepreload|preload)"[^>]*>/g, "")
    .replace(/\/_next\/static\/[^"'\s)]+/g, "/_next/static/X")
    .replace(/\?v=\d+/g, "")
    .replace(/(srcSet|srcset)="[^"]*"/g, (m) => m.replace(/&amp;w=\d+/g, "").replace(/\s\d+w/g, ""))
    .replace(/></g, ">\n<");
}

async function get(url, opts = {}) {
  for (let i = 0; i < 3; i++) {
    try {
      return await fetch(url, { redirect: "manual", ...opts });
    } catch (err) {
      if (i === 2) throw err;
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
}

const safe = (p) => (p === "/" ? "_home" : p.replace(/^\//, "").replace(/[/?=&]/g, "_")).slice(0, 120);

async function main() {
  await mkdir(out, { recursive: true });
  const sitemapRes = await get(`${base}/sitemap.xml`);
  const sitemap = await sitemapRes.text();
  await writeFile(path.join(out, "sitemap.xml"), sitemap.replace(/></g, ">\n<"));
  await writeFile(path.join(out, "robots.txt"), await (await get(`${base}/robots.txt`)).text());
  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  const posts = urls.filter((u) => u.startsWith("/blog/")).slice(0, 5);
  const series = urls.filter((u) => u.split("/").length === 4 && !u.startsWith("/blog/") && !u.startsWith("/pomeshtenia")).filter((_, i) => i % 1500 === 0);
  const cats = urls.filter((u) => u.split("/").length === 3 && !u.startsWith("/blog/") && !u.startsWith("/pomeshtenia") && !u.startsWith("/kategorii") && !u.startsWith("/stranitsi")).slice(0, 2);
  const pages = [...new Set([...fixed, ...posts, ...series, ...cats])];
  const report = [];
  for (const p of pages) {
    const res = await get(base + p);
    const body = await res.text();
    report.push(`${res.status} ${p}`);
    await writeFile(path.join(out, `${safe(p)}.html`), normalize(body));
  }
  // стари адреси: първите 15, после всеки 400-ен
  const redirects = JSON.parse(await readFile("data/redirects.json", "utf8"));
  const old = redirects.filter((r, i) => (i < 15 || i % 400 === 0) && !r.from.includes(":page")).map((r) => r.from);
  old.push("/bg/38/2/laminat.htm", "/bg/blog", "/bg/nyama-takav-adres.htm");
  const lines = [];
  for (const from of old) {
    const res = await get(base + encodeURI(from));
    lines.push(`${res.status} ${from} -> ${res.headers.get("location")?.replace(base, "") ?? "-"}`);
  }
  await writeFile(path.join(out, "_old-urls.txt"), lines.join("\n") + "\n");
  await writeFile(path.join(out, "_pages.txt"), report.join("\n") + "\n");
  console.log(`${pages.length} страници, ${old.length} стари адреса → ${out}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
