/**
 * Сборката за Cloudflare Workers (пробният сайт, wrangler.jsonc). Нищо не качва.
 *
 *   npm run cf:build
 *
 * 1. `npm run shards`: каталогът на парчета и каталожният индекс за агента → `.shards/`.
 * 2. `opennextjs-cloudflare build`: `next build`, после Worker-ът в `.open-next/`.
 * 3. Парчетата → `.open-next/assets/_data/`.
 * 4. Готовите страници → `.open-next/assets/_html/`: страниците, които Next рисува при сборката, се копират;
 *    страниците на каталога (те четат параметри от адреса и Next не ги рисува при сборката) се отварят една по една
 *    от току-що построения сайт, пуснат местно, и отговорът се записва (списъкът е `.shards/pages.json`).
 *    Така маршрутите в Next остават едни и същи със и без параметри (lib/routing/snapshots.ts).
 * 5. Проверка на лимитите на безплатния план за статични файлове: до 20 000 файла, до 25 MiB на файл
 *    (https://developers.cloudflare.com/workers/platform/limits/#static-assets). Над тях сборката спира.
 *
 * Адресът на сайта се чете от wrangler.jsonc (`vars.M2_AGENT_CATALOG_ORIGIN`). Публикуваното от панела
 * (`.admin-local/`) не влиза: пробният сайт показва каталога както идва от източника. Тайни не се четат и не се пишат.
 */
import { spawn, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const MAX_FILES = 20_000;
const MAX_FILE_BYTES = 25 * 1024 * 1024;

const wrangler = readFileSync(path.join(ROOT, "wrangler.jsonc"), "utf8");
const origin = /"M2_AGENT_CATALOG_ORIGIN"\s*:\s*"(https:\/\/[^"/]+)"/.exec(wrangler)?.[1];
if (!origin) throw new Error("wrangler.jsonc: липсва vars.M2_AGENT_CATALOG_ORIGIN (https://…, без път)");

// Знакът за готова сборка (.open-next/build-ok.json) се записва чак накрая; без него `npm run cf:deploy` отказва да
// качи (scripts/cf-deploy.mjs). Така спряла по средата сборка не може да стигне до сайта.
const STAMP = path.join(ROOT, ".open-next/build-ok.json");
const LOCK = path.join(ROOT, ".cf-build.lock");
rmSync(STAMP, { force: true });
writeFileSync(LOCK, `${process.pid} ${new Date().toISOString()}\n`);
process.on("exit", () => rmSync(LOCK, { force: true }));

const missing = (name) => path.join(ROOT, `.cf-build-no-${name}.json`);
const env = {
  ...process.env,
  M2_NOINDEX: "1",
  M2_IMAGES_UNOPTIMIZED: "1",
  M2_AGENT_CATALOG_ORIGIN: origin,
  NEXT_PUBLIC_SITE_URL: origin,
  // публикуваното от панела е местно и не влиза в пробния сайт
  SITE_DATA_FILE: missing("site"),
  CONTENT_DATA_FILE: missing("content"),
  REDIRECTS_DATA_FILE: missing("redirects"),
  NEXT_TELEMETRY_DISABLED: "1",
};
// сборката рисува от целия файл; на парчета чете само готовият сайт
delete env.M2_CATALOG;
delete env.NEXT_DIST_DIR;
// конфигураторът на врати и цените „от“ в каталога: наборът с крайните цени (.door-data/public.json, извън git).
// Сборката НЕ излиза мълчаливо с демо вратите: без набора или с над 10% модели без цена тя спира
// (scripts/check-door-data.ts). Съзнателна сборка с демо набора: node scripts/cf-build.mjs --demo-doors
const demoDoors = process.argv.includes("--demo-doors");
{
  const guard = spawnSync(process.execPath, ["node_modules/tsx/dist/cli.mjs", "scripts/check-door-data.ts", ...(demoDoors ? ["--allow-missing"] : [])], { cwd: ROOT, stdio: "inherit" });
  if (guard.status !== 0) {
    console.error("Сборката спря: наборът на вратите липсва или не минава проверката. За сборка с демо набора: --demo-doors");
    process.exit(1);
  }
}
if (existsSync(path.join(ROOT, ".door-data/public.json"))) {
  env.M2_DOOR_DATA = "public";
  // каталогът на парчета взима цените „от“ на вратите от същия набор (lib/doors/catalog-prices.ts)
  env.M2_DOOR_CONFIG_PRICES = "1";
  console.log("Конфигуратор на врати: сборката взима .door-data/public.json (крайни цени).");
} else {
  delete env.M2_DOOR_DATA;
  console.log("⚠ Конфигуратор на врати: .door-data/public.json липсва, сборката е с ДЕМО набора (--demo-doors).");
}

function run(label, command, args) {
  console.log(`\n== ${label}`);
  const result = spawnSync(command, args, { cwd: ROOT, env, stdio: "inherit", shell: process.platform === "win32" });
  if (result.status !== 0) {
    console.error(`${label}: неуспешно (код ${result.status})`);
    process.exit(result.status ?? 1);
  }
}

/**
 * Пуска построения сайт местно, отваря всяка страница от `.shards/pages.json` и записва отговора като готова страница.
 * Заявките са с User-Agent на бот за връзки: за тях Next слага заглавието и описанието в <head>, както при страниците,
 * нарисувани при сборката. Страница с отговор, различен от 200, не се записва; грешка 5xx спира сборката.
 */
async function snapshotPages() {
  const list = JSON.parse(readFileSync(path.join(ROOT, ".shards/pages.json"), "utf8"));
  const port = Number(process.env.M2_SNAPSHOT_PORT || 3260);
  const base = `http://127.0.0.1:${port}`;
  console.log(`\n== Готови страници на каталога: ${list.length} адреса от ${base}`);
  const server = spawn(process.execPath, [path.join(ROOT, "node_modules/next/dist/bin/next"), "start", "-p", String(port), "-H", "127.0.0.1"], { cwd: ROOT, env, stdio: ["ignore", "ignore", "inherit"] });
  let exited = false;
  server.on("exit", () => (exited = true));
  const headers = { "User-Agent": "facebookexternalhit/1.1 (m2 cf-build snapshot)", Accept: "text/html" };
  try {
    for (let attempt = 0; ; attempt++) {
      if (exited) throw new Error("местният сайт спря преди да отговори (зает порт? M2_SNAPSHOT_PORT задава друг)");
      try {
        const ready = await fetch(`${base}/robots.txt`, { signal: AbortSignal.timeout(5000) });
        if (ready.ok) break;
      } catch {
        // още не е готов
      }
      if (attempt > 120) throw new Error("местният сайт не отговори за 60 s");
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
    // robots.txt: готов файл, за да не го рисува Next при всяка заявка (cloudflare/worker.ts го подава от тук)
    const robots = await fetch(`${base}/robots.txt`, { signal: AbortSignal.timeout(30_000) });
    const robotsText = await robots.text();
    if (!robots.ok || !/^User-Agent:/im.test(robotsText)) throw new Error(`robots.txt: отговор ${robots.status}`);
    mkdirSync(html, { recursive: true });
    writeFileSync(path.join(html, "robots.txt"), robotsText);
    const kinds = {};
    const skipped = [];
    let saved = 0;
    let savedData = 0;
    let retried = 0;
    let next = 0;
    const started = Date.now();
    // местният сървър понякога прекъсва връзката, когато компютърът е натоварен: до три опита с пауза
    async function get(url, requestHeaders, redirect) {
      for (let attempt = 1; ; attempt++) {
        try {
          const response = await fetch(base + url, { headers: requestHeaders, redirect, signal: AbortSignal.timeout(120_000) });
          return { response, text: await response.text() };
        } catch (error) {
          if (attempt >= 3) throw new Error(`${url}: ${error instanceof Error ? error.message : error} (след ${attempt} опита)`);
          retried++;
          await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
        }
      }
    }
    async function worker() {
      while (next < list.length) {
        const page = list[next++];
        const { response, text } = await get(page.url, headers, "manual");
        if (response.status >= 500) throw new Error(`${page.url}: отговор ${response.status}`);
        if (response.status !== 200 || !(response.headers.get("content-type") ?? "").includes("text/html")) {
          skipped.push(`${page.url} (${response.status})`);
          continue;
        }
        if (!text.trimEnd().endsWith("</html>")) throw new Error(`${page.url}: непълна страница`);
        const target = path.join(html, `${page.key}.html`);
        mkdirSync(path.dirname(target), { recursive: true });
        writeFileSync(target, text);
        // данните за преход към същата страница (DECISIONS.md № 146): пълният отговор на Next за заявка със заглавие RSC.
        // Без кода в адреса (`_rsc`) Next първо пренасочва към адреса с него, затова пренасочването се следва.
        const data = await get(page.url, { RSC: "1" }, "follow");
        if (data.response.status !== 200 || !(data.response.headers.get("content-type") ?? "").includes("text/x-component") || data.text.length < 200) {
          throw new Error(`${page.url}: данните за преход липсват (отговор ${data.response.status}, ${data.response.headers.get("content-type")})`);
        }
        const dataTarget = path.join(rsc, `${page.key}.rsc`);
        mkdirSync(path.dirname(dataTarget), { recursive: true });
        writeFileSync(dataTarget, data.text);
        savedData++;
        saved++;
        kinds[page.kind] = (kinds[page.kind] ?? 0) + 1;
        if (saved % 1000 === 0) console.log(`  ${saved} от ${list.length} (${Math.round((Date.now() - started) / 1000)} s)`);
      }
    }
    await Promise.all(Array.from({ length: 6 }, worker));
    const summary = Object.entries(kinds).map(([kind, n]) => `${kind}: ${n}`).join(", ");
    console.log(`  готово за ${Math.round((Date.now() - started) / 1000)} s${retried ? `; повторени заявки: ${retried}` : ""}`);
    return { saved, savedData, skipped, summary };
  } finally {
    server.kill();
  }
}

run("Парчета на каталога", "npm", ["run", "shards"]);
run("Сборка за Cloudflare", "npx", ["opennextjs-cloudflare", "build"]);

const assets = path.join(ROOT, ".open-next/assets");
if (!existsSync(assets)) throw new Error(".open-next/assets липсва след сборката");

// парчетата на каталога: вътрешни файлове, отвън са 404 (cloudflare/worker.ts)
rmSync(path.join(assets, "_data"), { recursive: true, force: true });
cpSync(path.join(ROOT, ".shards"), path.join(assets, "_data"), { recursive: true });
// списъкът на страниците е само за сборката
rmSync(path.join(assets, "_data/pages.json"), { force: true });

// статичният индекс за филтрите и търсенето (решение № 131): файловете, които `next build` е записал за `/idx/…`,
// стават статични файлове и се подават без Worker-а (wrangler.jsonc: "!/idx/*")
const idxFrom = path.join(ROOT, ".next/server/app/idx");
const idxTo = path.join(assets, "idx");
rmSync(idxTo, { recursive: true, force: true });
mkdirSync(idxTo, { recursive: true });
const IDX_LIMIT = 1536 * 1024;
let idxFiles = 0;
let idxBytes = 0;
const idxBig = [];
for (const entry of existsSync(idxFrom) ? readdirSync(idxFrom) : []) {
  if (!entry.endsWith(".json.body")) continue;
  const name = entry.replace(/\.body$/, "");
  const size = statSync(path.join(idxFrom, entry)).size;
  cpSync(path.join(idxFrom, entry), path.join(idxTo, name));
  idxFiles++;
  idxBytes += size;
  // търсенето е един файл за целия каталог; файловете на категориите имат таван (lib/catalog/facets/files.ts)
  if (size > IDX_LIMIT && name !== "search.json") idxBig.push(`${name} (${Math.round(size / 1024)} KB)`);
}
if (!idxFiles) throw new Error("статичният индекс липсва: .next/server/app/idx е празна (app/idx/[file]/route.ts)");
if (idxBig.length) throw new Error(`файл на индекса над ${IDX_LIMIT / 1024} KB: ${idxBig.join(", ")} → добавете категорията в SPLIT_ROOTS (lib/catalog/facets/files.ts)`);
console.log(`\n== Статичен индекс: ${idxFiles} файла, ${(idxBytes / 1024 / 1024).toFixed(2)} MB`);

// готовите страници 1: всичко, което `next build` е нарисувало като HTML с отговор 200
const pages = path.join(ROOT, ".next/server/app");
const html = path.join(assets, "_html");
// данните за преход между страници (RSC), по един файл до всяка готова страница
const rsc = path.join(assets, "_rsc");
rmSync(html, { recursive: true, force: true });
rmSync(rsc, { recursive: true, force: true });
let copied = 0;
let copiedData = 0;
const noData = [];
function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(file);
      continue;
    }
    if (!entry.name.endsWith(".html")) continue;
    const relative = path.relative(pages, file).replaceAll("\\", "/");
    // страниците за грешки не са готови страници
    if (relative.startsWith("_")) continue;
    const meta = file.replace(/\.html$/, ".meta");
    if (existsSync(meta)) {
      const { status } = JSON.parse(readFileSync(meta, "utf8"));
      if (status && status !== 200) continue;
    }
    const target = path.join(html, relative);
    mkdirSync(path.dirname(target), { recursive: true });
    cpSync(file, target);
    copied++;
    const data = file.replace(/\.html$/, ".rsc");
    if (existsSync(data)) {
      const dataTarget = path.join(rsc, relative.replace(/\.html$/, ".rsc"));
      mkdirSync(path.dirname(dataTarget), { recursive: true });
      cpSync(data, dataTarget);
      copiedData++;
    } else noData.push(relative);
  }
}
walk(pages);

// готовите страници 2: страниците на каталога, отворени от построения сайт
const snapshot = await snapshotPages();

// файловете, които Cloudflare подава направо (без Worker-а), също носят noindex
writeFileSync(path.join(assets, "_headers"), "/*\n  X-Robots-Tag: noindex, nofollow\n");

let files = 0;
let bytes = 0;
let largest = { file: "", size: 0 };
const groups = {};
function count(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      count(file);
      continue;
    }
    const size = statSync(file).size;
    files++;
    bytes += size;
    const top = path.relative(assets, file).split(path.sep)[0];
    groups[top] = (groups[top] ?? 0) + 1;
    if (size > largest.size) largest = { file: path.relative(assets, file), size };
  }
}
count(assets);

const mb = (n) => `${(n / 1024 / 1024).toFixed(1)} MiB`;
console.log(`\n== Статични файлове`);
console.log(`Готови страници: ${copied + snapshot.saved} (от сборката на Next: ${copied}; записани от построения сайт: ${snapshot.saved} — ${snapshot.summary})`);
console.log(`Данни за преход (RSC): ${copiedData + snapshot.savedData} файла (от сборката на Next: ${copiedData}; записани от построения сайт: ${snapshot.savedData})${noData.length ? `; без данни: ${noData.join(", ")}` : ""}`);
if (noData.length) {
  console.error("Готова страница без данни за преход: преходът към нея би минал през Next. Нищо не се качва.");
  process.exit(1);
}
if (snapshot.skipped.length) console.log(`Без готова страница (рисува ги Next при заявка): ${snapshot.skipped.length}, например ${snapshot.skipped.slice(0, 5).join(", ")}`);
console.log(`Файлове: ${files} от ${MAX_FILES} (${Object.entries(groups).map(([k, v]) => `${k}: ${v}`).join(", ")})`);
console.log(`Общо: ${mb(bytes)}. Най-голям: ${largest.file} (${mb(largest.size)}) от ${mb(MAX_FILE_BYTES)}`);
const worker = path.join(ROOT, ".open-next/server-functions/default/handler.mjs");
if (existsSync(worker)) console.log(`Сървърната част: ${mb(statSync(worker).size)} (handler.mjs; лимитът за целия Worker е 64 MiB)`);
if (files > MAX_FILES || largest.size > MAX_FILE_BYTES) {
  console.error("Над лимита на безплатния план за статични файлове. Нищо не се качва.");
  process.exit(1);
}
console.log(`Адрес на сайта в сборката: ${origin}`);

// сборката е завършила и е минала проверките: знакът, който cf-deploy.mjs иска
const commit = spawnSync("git", ["rev-parse", "HEAD"], { cwd: ROOT, encoding: "utf8" }).stdout.trim();
writeFileSync(STAMP, `${JSON.stringify({ builtAt: new Date().toISOString(), commit, origin, pages: copied + snapshot.saved, dataFiles: copiedData + snapshot.savedData, expectedPages: snapshot.saved + snapshot.skipped.length, skipped: snapshot.skipped.length, files, indexFiles: idxFiles, doorData: process.env.M2_DOOR_DATA ?? "" }, null, 2)}\n`);
console.log("Сборката е готова за качване: .open-next/build-ok.json");
