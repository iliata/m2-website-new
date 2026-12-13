/**
 * Проверка на „Каталог → Конфигуратор на врати“ в панела (фаза D3), на 1440 и 390 px, с демо набора:
 * собственикът сваля таблиците, качва повреден файл (отказ с обяснение, нищо не се променя), качва валиден файл
 * (чернова, сайтът още е със старите данни), публикува (сайтът показва новите), качва седемте таблици CSV,
 * отказва черновата и връща вградения набор. Редакторът и продажбите не могат да качват и да свалят.
 *
 * Сайтът трябва да върви при разработка със собствена папка за качените данни:
 *   DOOR_DATA_DIR=<папка> M2_DOOR_CONFIG_PRICES=1 NEXT_DIST_DIR=.next-agent npx next dev -p 3270
 *   BASE_URL=http://localhost:3270 npx tsx scripts/check-doors-admin.ts
 * Данните са измислени (data/door-configurator/demo.json). Нищо не излиза навън.
 */
import "./env-d";
import fs from "node:fs";
import path from "node:path";
import type { Browser, Page } from "playwright";

const base = process.env.BASE_URL ?? "http://localhost:3270";
const shots = path.join("screenshots", "doors");
const tmp = path.join("D:/dev-cache/tmp", `door-admin-${Date.now()}`);
const PAGE = "/admin/katalog/vrati";
const SHEETS = ["settings", "collections", "options", "applies", "rules", "coverage", "prices"];

const results: [string, boolean][] = [];
const check = (label: string, ok: boolean, detail = "") => {
  results.push([label, ok]);
  console.log(`${ok ? "✓" : "✗"} ${label}${!ok && detail ? ` — ${detail}` : ""}`);
};

async function as(browser: Browser, role: "owner" | "editor" | "sales", width = 1440) {
  const phone = width < 700;
  const ctx = await browser.newContext({ viewport: { width, height: phone ? 844 : 900 }, isMobile: phone, hasTouch: phone, acceptDownloads: true });
  await ctx.addCookies([{ name: "m2_admin_dev", value: `u-${role}`, url: base }]);
  return ctx;
}

async function main() {
  fs.mkdirSync(shots, { recursive: true });
  fs.mkdirSync(tmp, { recursive: true });
  const demo = JSON.parse(fs.readFileSync("data/door-configurator/demo.json", "utf8"));
  const write = (name: string, value: unknown) => {
    const file = path.join(tmp, name);
    fs.writeFileSync(file, typeof value === "string" ? value : JSON.stringify(value));
    return file;
  };
  const changed = structuredClone(demo);
  changed.id = "proba-kachvane";
  changed.collections[0].label = "Sofia Proba";
  const broken = structuredClone(demo);
  broken.rules[0].deny = ["niama-takava"];
  broken.pricing.coefficient = -1;

  const { chromium } = await import("playwright");
  const browser = await chromium.launch();
  try {
    const ctx = await as(browser, "owner");
    const page = await ctx.newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const open = async (url: string, p: Page = page) => {
      await p.goto(`${base}${url}`, { waitUntil: "networkidle" });
    };
    const upload = async (files: string[]) => {
      // резултатът от предишното качване стои на страницата: чака се новият (друг час на качване)
      const before = (await page.locator("[data-door-upload-result]").count()) ? await page.locator("[data-door-upload-result]").getAttribute("data-door-upload-at") : "";
      await page.locator('[data-door-upload] input[type="file"]').setInputFiles(files);
      await page.locator('[data-door-upload] button[type="submit"]').click();
      await page.waitForFunction((was) => { const el = document.querySelector("[data-door-upload-result]"); return !!el && el.getAttribute("data-door-upload-at") !== was; }, before);
      await page.waitForLoadState("networkidle");
    };
    const siteCollection = async () => {
      const site = await ctx.newPage();
      await open("/konfigurator-vrati", site);
      const label = (await site.locator('[data-door-collection="sofia"] .dc-card-label').innerText()).trim();
      await site.close();
      return label;
    };

    await open(PAGE);
    // чисто начало: ако предишно пускане е оставило качени данни
    if (await page.locator("[data-door-discard]").count()) await Promise.all([page.waitForURL(`${base}${PAGE}`), page.locator("[data-door-discard]").click()]);
    if (await page.locator("[data-door-revert]").count()) await Promise.all([page.waitForLoadState("networkidle"), page.locator("[data-door-revert]").click()]);
    await open(PAGE);

    check("панел: в менюто на собственика има „Конфигуратор на врати“", (await page.locator(`nav a[href="${PAGE}"]`).count()) >= 1);
    check("начало: на сайта е вграденият набор, означен като демо", (await page.locator("[data-door-live]").getAttribute("data-door-live")) === "built-in" && (await page.locator("[data-door-live]").innerText()).includes("Демо данни"));
    const rows = await page.locator('[data-door-report="live"] [data-door-collection-row]').count();
    check("отчет: колекциите на вградения набор с бройки модели, цени и чертежи", rows === demo.collections.length && (await page.locator('[data-door-report="live"]').innerText()).includes("Правила за съвместимост"));
    check("отчет: в страницата няма цени", !/€|\d+,\d\d\s*лв/.test(await page.locator("main").innerText()));

    /* таблиците за попълване */
    const downloaded: string[] = [];
    for (const sheet of SHEETS) {
      const [download] = await Promise.all([page.waitForEvent("download"), page.locator(`[data-door-tables] a[href$="ime=${sheet}"]`).click()]);
      const file = path.join(tmp, `${sheet}.csv`);
      await download.saveAs(file);
      downloaded.push(file);
    }
    const head = (name: string) => fs.readFileSync(path.join(tmp, `${name}.csv`), "utf8").replace(/^\uFEFF/, "").split(/\r?\n/)[0];
    check("таблици: седемте таблици се свалят с очакваните колони", head("collections") === "id;label;line;hint;catalog_series;catalog_variant" && head("prices") === "id;line;kind;param;when;list;code" && head("rules").startsWith("id;param;when"));

    /* повреден файл */
    await upload([write("povreden.json", broken)]);
    const failed = page.locator("[data-door-upload-result]");
    check("повреден файл: отказ с обяснение какво не е наред", (await failed.getAttribute("data-door-upload-result")) === "failed" && (await failed.innerText()).includes("niama-takava") && (await failed.locator(".ad-errors li").count()) >= 2, await failed.innerText());
    check("повреден файл: няма чернова и сайтът не е променен", (await page.locator("[data-door-draft]").count()) === 0 && (await siteCollection()) === "Sofia");
    await upload([write("ne-e.json", "{не е json")]);
    check("файл, който не е JSON: отказ", (await failed.innerText()).includes("не е валиден JSON"));
    await upload([write("belezhki.txt", "x")]);
    check("друг вид файл: отказ", (await failed.innerText()).includes("приемат се само .json и .csv"));

    /* валиден файл → чернова → публикуване */
    await upload([write("nabor.json", changed)]);
    check("валиден файл: става чернова с отчет", (await failed.getAttribute("data-door-upload-result")) === "ok" && (await page.locator('[data-door-report="draft"]').innerText()).includes("Sofia Proba") && (await page.locator('[data-door-report="draft"]').innerText()).includes("proba-kachvane"));
    check("чернова: сайтът още показва старите данни", (await siteCollection()) === "Sofia");
    await page.locator("[data-door-draft]").screenshot({ path: path.join(shots, "1440-14-panel-chernova.png") });
    await Promise.all([page.waitForURL(`${base}${PAGE}`), page.locator("[data-door-publish]").click()]);
    await page.waitForLoadState("networkidle");
    check("публикуване: панелът казва, че на сайта е каченият набор", (await page.locator("[data-door-live]").getAttribute("data-door-live")) === "uploaded" && (await page.locator('[data-door-report="live"]').innerText()).includes("Sofia Proba") && (await page.locator("[data-door-draft]").count()) === 0);
    check("публикуване: конфигураторът на сайта показва новите данни", (await siteCollection()) === "Sofia Proba");

    /* седемте таблици CSV → чернова → отказ */
    await upload(downloaded.slice(0, 6));
    check("таблици без една: отказ, казва коя липсва", (await failed.innerText()).includes("Липсват таблиците: prices"));
    await upload(downloaded);
    check("седемте таблици: приети като чернова със същите колекции", (await failed.getAttribute("data-door-upload-result")) === "ok" && (await page.locator('[data-door-report="draft"] [data-door-collection-row]').count()) === demo.collections.length);
    await Promise.all([page.waitForURL(`${base}${PAGE}`), page.locator("[data-door-discard]").click()]);
    await page.waitForLoadState("networkidle");
    check("отказ на черновата: черновата я няма, сайтът е със същите данни", (await page.locator("[data-door-draft]").count()) === 0 && (await siteCollection()) === "Sofia Proba");

    /* връщане на вградения набор */
    await Promise.all([page.waitForLoadState("networkidle"), page.locator("[data-door-revert]").click()]);
    await page.locator('[data-door-live="built-in"]').waitFor();
    check("връщане: на сайта пак е вграденият набор", (await siteCollection()) === "Sofia");
    await page.locator("main").screenshot({ path: path.join(shots, "1440-15-panel-vnasyane.png") });

    /* журналът */
    await open("/admin/nastroyki/zhurnal");
    check("журнал: качването, публикуването и свалянето са записани, без цени", (await page.locator("main").innerText()).includes("door_data") && !/"list"|€/.test(await page.locator("main").innerText()));
    check("няма грешки в браузъра", errors.length === 0, errors.join(" | "));
    await ctx.close();

    /* телефон */
    const phoneCtx = await as(browser, "owner", 390);
    const phone = await phoneCtx.newPage();
    await open(PAGE, phone);
    check("390: страницата не е по-широка от екрана", ((await phone.evaluate("document.documentElement.scrollWidth")) as number) <= 390);
    await phone.screenshot({ path: path.join(shots, "390-15-panel-vnasyane.png"), fullPage: true });
    await phoneCtx.close();

    /* другите роли */
    for (const role of ["editor", "sales"] as const) {
      const other = await as(browser, role);
      const p = await other.newPage();
      await open(PAGE, p);
      const text = await p.locator("main").innerText();
      check(`${role}: няма качване и таблици; менюто не показва раздела`, (await p.locator("[data-door-upload], [data-door-tables]").count()) === 0 && text.includes("само от собственика") && (await p.locator(`nav a[href="${PAGE}"]`).count()) === 0, text.slice(0, 120));
      const res = await p.request.get(`${base}${PAGE}/tablitsa?ime=prices`);
      check(`${role}: пряк адрес на таблицата с цените е отказан (403)`, res.status() === 403, String(res.status()));
      await other.close();
    }
    const anon = await browser.newContext();
    const res = await anon.request.get(`${base}${PAGE}/tablitsa?ime=prices`, { maxRedirects: 0 });
    check("без вход: таблицата с цените не се дава", res.status() === 401 || res.status() === 403, String(res.status()));
    await anon.close();
  } finally {
    await browser.close();
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  const failedChecks = results.filter(([, ok]) => !ok);
  console.log(`\n${results.length - failedChecks.length}/${results.length} проверки минаха.`);
  if (failedChecks.length) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
