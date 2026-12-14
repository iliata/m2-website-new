/**
 * Качване на пробния сайт в Cloudflare Workers, с предпазител.
 *
 *   npm run cf:deploy
 *
 * Качва само сборка, която `npm run cf:build` е завършил успешно. Преди `wrangler deploy` проверява:
 *   1. няма сборка в ход (.cf-build.lock);
 *   2. знакът за готова сборка .open-next/build-ok.json съществува (cf-build го трие в началото и го пише чак накрая);
 *   3. след сборката не са променяни файлове на сайта (само документи, графът, тестове) и тя не е по-стара от 24 часа;
 *   4. резултатът е цял: началната страница, robots.txt, индексът за търсене, Worker-ът, парчетата на каталога;
 *   5. броят на файловете с готови страници (_html) и с данни за преход (_rsc) на диска е този от знака и е в очакваните граници (поне 95% от списъка).
 * При проблем спира с грешка и не качва нищо. Проверки и сборка не се пускат едновременно (вижте docs/DEPLOY.md).
 */
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const assets = path.join(ROOT, ".open-next/assets");
const stop = (reason) => {
  console.error(`Качването е спряно: ${reason}\nНищо не е качено. Пуснете npm run cf:build и го изчакайте да свърши.`);
  process.exit(1);
};

if (existsSync(path.join(ROOT, ".cf-build.lock"))) stop("в момента върви сборка (.cf-build.lock)");
const stampFile = path.join(ROOT, ".open-next/build-ok.json");
if (!existsSync(stampFile)) stop("няма завършена сборка (.open-next/build-ok.json липсва: сборката е спряла с грешка или не е пускана)");
const stamp = JSON.parse(readFileSync(stampFile, "utf8"));

const head = spawnSync("git", ["rev-parse", "HEAD"], { cwd: ROOT, encoding: "utf8" }).stdout.trim();
// след сборката може да са записани само неща, които не влизат в сайта: документи, графът, тестове и този скрипт
if (stamp.commit !== head) {
  const OUTSIDE = /^(docs\/|graphify-out\/|tests\/|reports\/|\.scratch\/|scripts\/cf-deploy\.mjs$|[^/]+\.md$)/;
  const diff = spawnSync("git", ["diff", "--name-only", String(stamp.commit), head], { cwd: ROOT, encoding: "utf8" });
  const changed = diff.status === 0 ? diff.stdout.split("\n").filter((file) => file && !OUTSIDE.test(file)) : ["(сборката е от непознат commit)"];
  if (changed.length) stop(`след сборката (${String(stamp.commit).slice(0, 7)}) са променени файлове на сайта: ${changed.slice(0, 5).join(", ")}${changed.length > 5 ? ` и още ${changed.length - 5}` : ""}`);
}
const hours = (Date.now() - Date.parse(stamp.builtAt)) / 3_600_000;
if (!(hours >= 0 && hours < 24)) stop(`сборката е от ${stamp.builtAt}, по-стара от 24 часа`);

const need = [
  ["_html/index.html", 5_000],
  ["_html/robots.txt", 10],
  ["idx/search.json", 100_000],
  ["BUILD_ID", 1],
  ["../server-functions/default/handler.mjs", 1_000_000],
  ["../worker.js", 100],
];
for (const [file, min] of need) {
  const full = path.join(assets, file);
  if (!existsSync(full)) stop(`липсва ${file}`);
  if (statSync(full).size < min) stop(`${file} е твърде малък (${statSync(full).size} байта)`);
}
if (!readdirSync(path.join(assets, "idx")).some((name) => name.startsWith("search-cards."))) stop("липсват файловете с картите за търсенето (idx/search-cards.*)");
if (!existsSync(path.join(assets, "_data")) || readdirSync(path.join(assets, "_data")).length < 3) stop("липсват парчетата на каталога (_data)");

let pages = 0;
const walk = (dir) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) walk(path.join(dir, entry.name));
    else pages++;
  }
};
walk(path.join(assets, "_html"));
// страница, която и Next, и построеният сайт са записали, е един файл: на диска може да са с няколко по-малко
if (pages > stamp.pages || pages < stamp.pages - 20) stop(`готовите страници на диска са ${pages}, а сборката е записала ${stamp.pages}`);
if (pages < stamp.expectedPages * 0.95) stop(`готовите страници са ${pages} от очаквани ${stamp.expectedPages}`);
if (pages < 1000) stop(`готовите страници са само ${pages}`);
// всяка готова страница има и данни за преход (DECISIONS.md № 146): без тях менюто би викало Next
const htmlPages = pages;
pages = 0;
walk(path.join(assets, "_rsc"));
const dataFiles = pages;
pages = htmlPages;
if (dataFiles > stamp.dataFiles || dataFiles < stamp.dataFiles - 20) stop(`файловете с данни за преход на диска са ${dataFiles}, а сборката е записала ${stamp.dataFiles}`);
if (dataFiles < htmlPages - 1) stop(`данни за преход има за ${dataFiles} от ${htmlPages} готови страници`);

console.log(`Сборката е цяла: ${pages} готови страници, ${stamp.indexFiles} файла на индекса, commit ${head.slice(0, 7)}, от ${stamp.builtAt}. Качвам.`);
const result = spawnSync("npx", ["wrangler", "deploy", ...process.argv.slice(2)], { cwd: ROOT, stdio: "inherit", shell: true });
process.exit(result.status ?? 1);
