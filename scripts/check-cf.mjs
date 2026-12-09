/**
 * Проверка на пробния сайт в Cloudflare Workers: местно (`npm run cf:preview`, http://127.0.0.1:8787) или на
 * адреса `*.workers.dev` след качване.
 *
 *   node scripts/check-cf.mjs [адрес] [--no-form]
 *
 * Проверява: публичните страници (готови и рисувани при заявка), `X-Robots-Tag: noindex` на всеки отговор,
 * robots.txt, че вътрешните файлове (`/_data/`, `/_html/`) и панелът не се виждат, че адресите за агента отказват
 * неподписана заявка, старите адреси (301), и в браузър: помощникът стъпка по стъпка, втора страница в каталога и
 * изпращане на общата форма (връща номер Z-ГГГГ-000123; `--no-form` го пропуска). Запитването е с измислени данни
 * (`*.test`); имейл не се праща, защото пробният сайт няма ключове за поща.
 *
 * Зад Cloudflare Access: с `CF_ACCESS_CLIENT_ID` и `CF_ACCESS_CLIENT_SECRET` в средата (служебен токен) всяка
 * заявка към сайта носи двете заглавия на Access, а една заявка без тях проверява, че сайтът е заключен. Стойностите
 * не се печатат; към други сайтове (снимките от m2-bg.com) не се пращат. Без променливите нищо не се променя.
 *
 * Подписаните заявки на агента се проверяват с примерите на Python (scripts/agent-reference/), не тук: този файл
 * не чете ключове. Времето до всяка страница е по часовник; процесорното време се мери в Cloudflare.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const base = (args.find((a) => !a.startsWith("--")) ?? "http://127.0.0.1:8787").replace(/\/+$/, "");
const withForm = !args.includes("--no-form");
if (existsSync("D:/dev-cache/ms-playwright")) process.env.PLAYWRIGHT_BROWSERS_PATH ??= "D:/dev-cache/ms-playwright";

let failed = 0;
const rows = [];
function check(name, ok, detail = "") {
  if (!ok) failed++;
  rows.push(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
  console.log(rows.at(-1));
}

const accessId = (process.env.CF_ACCESS_CLIENT_ID ?? "").trim();
const accessSecret = (process.env.CF_ACCESS_CLIENT_SECRET ?? "").trim();
/** заглавията на служебния токен за Cloudflare Access, когато са зададени и двете променливи */
const access = accessId && accessSecret ? { "CF-Access-Client-Id": accessId, "CF-Access-Client-Secret": accessSecret } : {};
const behindAccess = Object.keys(access).length > 0;

async function get(url, init = {}, { bare = false } = {}) {
  const started = performance.now();
  const headers = { "User-Agent": "m2-check-cf/1.0", ...(init.headers ?? {}), ...(bare ? {} : access) };
  const response = await fetch(base + url, { redirect: "manual", signal: AbortSignal.timeout(60_000), ...init, headers });
  const text = await response.text();
  return { status: response.status, headers: response.headers, text, ms: Math.round(performance.now() - started) };
}

const noindex = (r) => (r.headers.get("x-robots-tag") ?? "").includes("noindex");

// по една страница от всеки вид от списъка на сборката; без него се ползват познати адреси
let sample = { category: "/podove/laminat", series: null, variant: null };
const pagesFile = path.join(ROOT, ".shards/pages.json");
if (existsSync(pagesFile)) {
  const pages = JSON.parse(readFileSync(pagesFile, "utf8"));
  const first = (kind, test = () => true) => pages.find((p) => p.kind === kind && test(p))?.url ?? null;
  sample = { category: first("category", (p) => p.url.startsWith("/podove/")) ?? sample.category, series: first("series", (p) => p.url.startsWith("/podove/")), variant: first("variant") };
}

console.log(`Пробен сайт: ${base}${behindAccess ? " (със служебен токен за Cloudflare Access)" : ""}\n`);

if (behindAccess) {
  // без токена Access не пуска до сайта: пренасочва към входа си или отказва
  for (const url of ["/", "/podove", "/api/agent/v1/inquiries", "/robots.txt"]) {
    const r = await get(url, {}, { bare: true });
    const location = r.headers.get("location") ?? "";
    const locked = (r.status === 302 && location.includes("cloudflareaccess.com")) || r.status === 401 || r.status === 403;
    check(`без токен Access не пуска: ${url}`, locked && !r.text.includes("__next"), `${r.status}${location ? " → вход на Access" : ""}`);
  }
}

const ready = [["начална", "/"], ["раздел", "/podove"], ["категория", sample.category], ["продукт", sample.series], ["продукт с избран цвят", sample.variant], ["шоурум", "/shourum"], ["блог", "/blog"], ["контакти", "/kontakti"], ["за нас", "/za-nas"], ["помощник", "/pomoshtnik"], ["визуализатор", "/vizualizator"], ["търсене", "/tarsene"]];
let home = null;
for (const [label, url] of ready) {
  if (!url) continue;
  const r = await get(url);
  if (url === "/") home = r;
  check(`готова страница: ${label} ${url}`, r.status === 200 && /<title>[^<]+<\/title>/.test(r.text) && r.text.trimEnd().endsWith("</html>") && noindex(r), `${r.status}, ${r.ms} ms${noindex(r) ? "" : ", без noindex"}`);
}

const dynamic = [["каталог с филтър", "/podove?ton=light"], ["търсене", "/tarsene?q=laminat"], ["помощник с избор", "/pomoshtnik?pomeshtenie=hol&vid=floors&vizhiya=light-wood"], ["разпродажба с раздел", "/kategorii/razprodazhba?razdel=podove"]];
for (const [label, url] of dynamic) {
  const r = await get(url);
  check(`рисувана при заявка: ${label} ${url}`, r.status === 200 && r.text.includes("</html>") && noindex(r), `${r.status}, ${r.ms} ms`);
}

const robots = await get("/robots.txt");
check("robots.txt забранява всичко", robots.status === 200 && /User-Agent: \*\s+Disallow: \/\s/i.test(robots.text + "\n"), String(robots.status));

for (const url of ["/_data/manifest.json", "/_data/categories.json", "/_data/search/podove.json", "/_html/index.html", "/_html/podove.html", "/_data/", "/_html"]) {
  const r = await get(url);
  check(`вътрешен файл не се вижда: ${url}`, r.status === 404 && noindex(r), String(r.status));
}

for (const url of ["/admin", "/admin/zapitvania", "/admin/katalog/serii"]) {
  const r = await get(url);
  check(`панелът дава 404: ${url}`, r.status === 404, String(r.status));
}

const missing = await get("/nyama-takava-stranitsa");
check("непозната страница дава 404 с изгледа на сайта", missing.status === 404 && missing.text.includes("</html>") && noindex(missing), String(missing.status));

const script = home && /(?:src|href)="(\/_next\/static\/[^"]+\.(?:js|css))"/.exec(home.text)?.[1];
if (script) {
  const r = await get(script);
  check("файл на Next се подава и носи noindex", r.status === 200 && noindex(r), `${r.status}, ${r.ms} ms`);
} else check("файл на Next се подава и носи noindex", false, "няма връзка към /_next/static в началната");

for (const [method, url] of [["GET", "/api/agent/v1/inquiries"], ["POST", "/api/agent/v1/status"], ["GET", "/api/agent/v1/catalog/index"]]) {
  const r = await get(url, method === "POST" ? { method, body: "{}", headers: { "Content-Type": "application/json" } } : {});
  check(`агент без подпис е отказан: ${method} ${url}`, r.status === 401, String(r.status));
}

const old = await get("/bg/38/laminat.htm");
check("стар адрес пренасочва с 301", old.status === 301 && Boolean(old.headers.get("location")), `${old.status} → ${old.headers.get("location") ?? "няма"}`);

/* ── в браузър ── */
const { chromium } = await import("playwright");
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  // токенът за Access само към пробния сайт, не и към други адреси (снимките идват от m2-bg.com)
  if (behindAccess) await context.route(`${base}/**`, (route) => route.continue({ headers: { ...route.request().headers(), ...access } }));
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));

  // помощникът: три избора един след друг, без презареждане на страницата
  await page.goto(`${base}/pomoshtnik`, { waitUntil: "networkidle" });
  const main = page.getByRole("main");
  const steps = [[/pomeshtenie=hol/, main.getByRole("link", { name: "Хол", exact: true })], [/vid=floors/, main.getByRole("link", { name: /^Под\b|Дървесен вид/iu }).first()], [/vizhiya=light-wood/, page.getByRole("link", { name: "Светло дърво" })]];
  let finder = true;
  for (const [address, link] of steps) {
    try {
      await link.click({ timeout: 15_000 });
      await page.waitForURL(address, { timeout: 30_000 });
    } catch {
      finder = false;
      break;
    }
  }
  const offers = finder && (await page.getByRole("heading", { name: /[1-9]\d* предложения за начало/ }).waitFor({ timeout: 30_000 }).then(() => true, () => false));
  check("помощникът стига до предложения след три избора", Boolean(offers), page.url().replace(base, ""));

  // каталогът: готовата страница, после втората страница на списъка (рисува я Next)
  await page.goto(`${base}/podove/laminat`, { waitUntil: "networkidle" });
  const second = page.locator('a[href*="stranitsa=2"]').first();
  let paged = false;
  if (await second.count()) {
    await second.click({ timeout: 15_000 }).catch(() => {});
    paged = await page.waitForURL(/stranitsa=2/, { timeout: 30_000 }).then(() => true, () => false);
  }
  check("втората страница на категория се отваря от готовата и показва продукти", paged && (await page.locator("main a[href^='/podove/laminat/']").count()) > 0, page.url().replace(base, ""));

  if (withForm) {
    await page.goto(`${base}/zapitvane`, { waitUntil: "networkidle" });
    const form = page.locator("form[data-bar-hide]:not([data-callback-form]):not([data-sample-form])").filter({ has: page.locator('input[name="consent"]') });
    await form.scrollIntoViewIfNeeded();
    await form.locator('input[name="name"]').fill("Проба Пробен сайт");
    await form.locator('input[name="email"]').fill(`staging-${Date.now()}@primer.test`);
    await form.locator('input[name="consent"]').check();
    const answer = page.waitForResponse((r) => r.url().endsWith("/api/zapitvane") && r.request().method() === "POST", { timeout: 60_000 });
    await form.locator('button[type="submit"]').click();
    const response = await answer.catch(() => null);
    const body = response ? await response.json().catch(() => null) : null;
    const number = body?.number ?? "";
    const shown = ((await form.locator("[data-inquiry-number]").first().textContent({ timeout: 15_000 }).catch(() => null)) ?? "").trim();
    check("формата записва запитване и показва номер", response?.status() === 200 && /^Z-\d{4}-\d{6}$/.test(number) && shown === number, `отговор ${response?.status() ?? "няма"}, номер ${number || "няма"}`);
    check("запитването не праща имейл (пробен режим)", body?.demo === true, body ? `demo: ${body.demo}` : "няма отговор");
  }
  check("без грешки на JavaScript в браузъра", errors.length === 0, errors.slice(0, 2).join(" | "));
} finally {
  await browser.close();
}

console.log(`\n${failed ? `Неуспешни: ${failed}` : "Всичко мина"} (${rows.length} проверки)`);
process.exit(failed ? 1 : 0);
