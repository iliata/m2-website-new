/**
 * Панелът е затворен в продукционна версия (ADMIN_PLAN.md, „Локален режим“, изискване 3).
 * Употреба: NEXT_DIST_DIR=.next-prod npx next build, после npm run check:admin-prod
 *
 * Пуска `next start` от .next-prod на порт 3100 (два пъти: нормално и с NODE_ENV=development, за да се види, че
 * разработческият вход не може да се включи отвън) и проверява:
 * - всеки адрес под /admin и /api/admin дава 404, и с бисквитката на разработческия вход;
 * - всяко сървърно действие на панела, извикано пряко с идентификатора му, не връща успех и не пипа данните;
 * - кодът на панела (стиловете и текстовете му) не е в пакетите на публичните страници.
 */
import { spawn, type ChildProcess } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const DIST = process.env.NEXT_DIST_DIR || ".next-prod";
const PORT = 3100;
const base = `http://localhost:${PORT}`;
const store = path.join(".admin-local", "store.json");
const published = path.join(".admin-local", "site-published.json");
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
  "/admin/nastroyki/zhurnal",
  "/admin/katalog/serii",
  "/admin/katalog/serii/naedro",
  "/admin/katalog/serii/skema-k-uno-hydro-plus",
  "/admin/katalog/serii/skema-k-uno-hydro-plus/pregled",
  "/admin/pregled/skema-k-uno-hydro-plus",
  "/admin/katalog/kachestvo",
  "/admin/katalog/tseni",
  "/admin/vizualizator/produkti",
  "/api/admin/zapitvania/csv",
];
// следи за кода на панела в публичните пакети: имена на класове и текстове само от панела
const MARKERS = ["ad-shell", "Поеми запитването", "m2_admin_dev", "Локален режим", "ad-catalog-list", "Спри пробването", "Редакция на едро"];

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
    .filter(([, v]) => (v.filename ?? "").replace(/\\/g, "/").match(/lib\/admin\/(catalog\/)?actions/))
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
  check(`${label}: действията на панела (запитвания и каталог) са намерени в сборката`, ids.length >= 15, `${ids.length}`);
  const before = hash(store) + hash(published);
  for (const id of ids) {
    const body = new FormData();
    body.set("1_number", "Z-2026-000101");
    body.set("1_userId", "u-owner");
    body.set("0", '["$K1"]');
    const res = await fetch(`${base}/`, { method: "POST", headers: { "Next-Action": id, cookie, Accept: "text/x-component" }, body });
    const text = await res.text();
    // действието стига до проверката и тя връща 404 (notFound) вместо резултат
    const refused = text.includes("NEXT_HTTP_ERROR_FALLBACK;404") && !text.includes('"status":"ok"');
    check(`${label}: пряко действие ${id.slice(0, 10)}… отказано с 404`, refused, `${res.status}`);
  }
  check(`${label}: локалните данни и публикуваният образ не са пипнати`, hash(store) + hash(published) === before);
}

async function publicBundles() {
  for (const page of ["/", "/podove", "/kontakti"]) {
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

async function main() {
  if (!existsSync(path.join(DIST, "BUILD_ID"))) throw new Error(`Няма продукционна сборка в ${DIST}: NEXT_DIST_DIR=${DIST} npx next build`);
  let child = await start({});
  try {
    await round("продукция");
    await publicBundles();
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
