/**
 * Панелът е затворен в продукционна версия (ADMIN_PLAN.md, „Локален режим“, изискване 3).
 * Употреба: NEXT_DIST_DIR=.next-prod npx next build, после npm run check:admin-prod
 *
 * Пуска `next start` от .next-prod на порт 3100 (ADMIN_PROD_PORT го сменя; два пъти: нормално и с NODE_ENV=development, за да се види, че
 * разработческият вход не може да се включи отвън) и проверява:
 * - всеки адрес под /admin и /api/admin дава 404, и с бисквитката на разработческия вход, и когато е поискан входът
 *   през Cloudflare Access без връзка с D1 (етап П1);
 * - всяко сървърно действие на панела, извикано пряко с идентификатора му, не връща успех и не пипа данните;
 * - кодът на панела (стиловете и текстовете му) не е в пакетите на публичните страници.
 */
import { spawn, type ChildProcess } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const DIST = process.env.NEXT_DIST_DIR || ".next-prod";
const PORT = Number(process.env.ADMIN_PROD_PORT) || 3100;
const base = `http://localhost:${PORT}`;
const store = path.join(".admin-local", "store.json");
const published = path.join(".admin-local", "site-published.json");
// публикуваното съдържание и пренасочванията от раздел „Съдържание и SEO“
const contentFiles = ["content-published.json", "redirects-published.json"].map((f) => path.join(".admin-local", f));
const results: [string, boolean, string?][] = [];
const check = (name: string, ok: boolean, info?: string) => {
  results.push([name, ok, info]);
  console.log(`${ok ? "OK  " : "FAIL"}  ${name}${info ? `  (${info})` : ""}`);
};

const ADMIN_URLS = [
  "/admin",
  "/admin/vhod",
  "/admin/zapitvania",
  "/admin/zapitvania/Z-2026-000101",
  "/admin/zapitvania?status=new",
  "/admin/nastroyki/zhurnal",
  "/admin/katalog/serii",
  "/admin/katalog/serii/naedro",
  "/admin/katalog/serii/skema-k-uno-hydro-plus",
  "/admin/katalog/serii/skema-k-uno-hydro-plus/pregled",
  "/admin/pregled/skema-k-uno-hydro-plus",
  "/admin/katalog/kachestvo",
  "/admin/katalog/tseni",
  "/admin/vizualizator/produkti",
  "/admin/sadarzhanie/nachalna",
  "/admin/sadarzhanie/stranitsi",
  "/admin/sadarzhanie/stranitsi/uslugi",
  "/admin/sadarzhanie/stranitsi/vaprosi",
  "/admin/sadarzhanie/blog",
  "/admin/sadarzhanie/blog/post-43",
  "/admin/sadarzhanie/obekti",
  "/admin/sadarzhanie/obekti/showroom",
  "/admin/nastroyki/firma",
  "/admin/nastroyki/firma/obshti-uslovia",
  "/admin/seo/zaglavia",
  "/admin/seo/adresi",
  "/admin/seo/karta",
  "/admin/pregled-sadarzhanie?kluch=faq",
  "/api/admin/zapitvania/csv",
  "/api/admin/session",
  "/admin/agent/zapitvania",
  "/admin/agent/zapitvania/00000000-0000-4000-8000-000000000001",
  "/admin/agent/sastoyanie",
];
// следи за кода на панела в публичните пакети: имена на класове и текстове само от панела
const MARKERS = ["ad-shell", "Запиши отговорника", "m2_admin_dev", "Локален режим", "ad-catalog-list", "Спри пробването", "Редакция на едро", "ad-doc-form", "Провери връзките", "Запази черновата", "pregled-sadarzhanie", "Срок за първа реакция", "Състояние на агента", "data-agent-health", "Добави бележката", "Дали и кога е изпратено", "Имейлът не е изпратен"];

const hash = (f: string) => (existsSync(f) ? createHash("sha256").update(readFileSync(f)).digest("hex") : "няма");

async function start(env: Record<string, string>): Promise<ChildProcess> {
  const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], {
    env: { ...process.env, NEXT_DIST_DIR: DIST, ...env },
    stdio: "pipe",
  });
  for (let i = 0; i < 120; i++) {
    try {
      const r = await fetch(`${base}/robots.txt`);
      if (r.ok) return child;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  child.kill();
  throw new Error("next start не тръгна");
}

function actionIds(): string[] {
  const f = path.join(DIST, "server", "server-reference-manifest.json");
  const m = JSON.parse(readFileSync(f, "utf8")) as { node?: Record<string, { filename?: string; exportedName?: string }> };
  return Object.entries(m.node ?? {})
    .filter(([, v]) => (v.filename ?? "").replace(/\\/g, "/").match(/lib\/admin\/(catalog\/|content\/|site-inquiries\/)?actions/))
    .map(([id]) => id);
}

async function round(label: string) {
  const cookie = "m2_admin_dev=u-owner";
  for (const url of ADMIN_URLS) {
    const plain = await fetch(`${base}${url}`, { redirect: "manual" });
    const withCookie = await fetch(`${base}${url}`, { redirect: "manual", headers: { cookie } });
    check(`${label}: ${url} → 404`, plain.status === 404 && withCookie.status === 404, `${plain.status} / с бисквитка ${withCookie.status}`);
  }

  const ids = actionIds();
  check(`${label}: действията на панела (запитвания, каталог и съдържание) са намерени в сборката`, ids.length >= 22, `${ids.length}`);
  const files = () => [store, published, ...contentFiles].map(hash).join("");
  const before = files();
  for (const id of ids) {
    const body = new FormData();
    body.set("1_id", "00000000-0000-4000-8000-000000000001");
    body.set("1_userId", "u-owner");
    body.set("0", '["$K1"]');
    const res = await fetch(`${base}/`, { method: "POST", headers: { "Next-Action": id, cookie, Accept: "text/x-component" }, body });
    const text = await res.text();
    // действието стига до проверката и тя връща 404 (notFound) вместо резултат
    const refused = text.includes("NEXT_HTTP_ERROR_FALLBACK;404") && !text.includes('"status":"ok"');
    check(`${label}: пряко действие ${id.slice(0, 10)}… отказано с 404`, refused, `${res.status}`);
  }
  check(`${label}: локалните данни и публикуваното (каталог, съдържание, пренасочвания) не са пипнати`, files() === before);
}

async function publicBundles() {
  for (const page of ["/", "/podove", "/kontakti", "/shourum", "/blog", "/uslugi"]) {
    const html = await (await fetch(`${base}${page}`)).text();
    const assets = [...html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]);
    let found = "";
    for (const a of new Set(assets)) {
      const code = await (await fetch(`${base}${a}`)).text();
      const hit = MARKERS.find((m) => code.includes(m));
      if (hit) found = `${a}: ${hit}`;
    }
    check(`публична ${page}: няма код на панела в ${assets.length} пакета`, !found && assets.length > 0, found || undefined);
  }
}

/** Публичната страна в продукция: старите адреси дават 301, страниците с данни от панела се отварят, картата на сайта е без панела */
async function publicSite() {
  for (const [from, to] of [["/bg/4/produkti.htm", "/produkti"], ["/bg", "/"]] as const) {
    const r = await fetch(`${base}${from}`, { redirect: "manual" });
    const loc = new URL(r.headers.get("location") ?? "/nyama", base).pathname;
    check(`продукция: ${from} → 301 ${to}`, r.status === 301 && loc === to, `${r.status} ${loc}`);
  }
  for (const page of ["/kontakti", "/shourum", "/zapitvane", "/uslugi", "/za-nas", "/blog"]) {
    const r = await fetch(`${base}${page}`);
    check(`продукция: ${page} → 200`, r.status === 200, String(r.status));
  }
  const xml = await (await fetch(`${base}/sitemap.xml`)).text();
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  check("продукция: картата на сайта е без /admin и без стари адреси", locs.length > 100 && !locs.some((p) => p.startsWith("/admin") || p.startsWith("/bg")), `${locs.length} адреса`);
}
async function main() {
  if (!existsSync(path.join(DIST, "BUILD_ID"))) throw new Error(`Няма продукционна сборка в ${DIST}: NEXT_DIST_DIR=${DIST} npx next build`);
  // входът през Access е поискан, но няма D1 (next start не е Cloudflare): панелът трябва да остане затворен
  let child = await start({ M2_ADMIN_AUTH: "access", M2_ACCESS_TEAM_DOMAIN: "m2-test", M2_ACCESS_AUD: "aud-check" });
  try {
    await round("продукция");
    await publicBundles();
    await publicSite();
  } finally {
    child.kill();
  }
  await new Promise((r) => setTimeout(r, 1500));
  // опит да се включи разработческият вход отвън: NODE_ENV е вграден при сглобяването, затова пак 404
  child = await start({ NODE_ENV: "development", ADMIN_LOCAL_STORE: path.resolve(store) });
  try {
    await round("продукция с NODE_ENV=development");
  } finally {
    child.kill();
  }
  const bad = results.filter((r) => !r[1]);
  console.log(`\n${results.length - bad.length} от ${results.length} проверки минаха.`);
  if (bad.length) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
