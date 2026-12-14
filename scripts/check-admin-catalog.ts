/**
 * Проверка на раздел „Каталог“ на панела в локален режим (сайтът трябва да върви: `npm run dev`).
 * Употреба: npm run check:admin-catalog   (BASE_URL по подразбиране http://localhost:3000)
 *
 * 1. Зарежда наново примерните данни (`npm run admin:seed`).
 * 2. Скрийншоти по роля на петте екрана: серии, редактор на серия, качество, продукти за пробване, промоции;
 *    1440 и 390 → screenshots/admin/.
 * 3. Какво вижда всяка роля: редакторът няма форма за промоция, продажбите само четат.
 * 4. Броячите за качество на таблото, на екран „Качество“ и дължината на списъка, който отварят, съвпадат.
 * 5. Целият път, на 1440 и на 390: серия се намира по код, сменят се етикетът и главната снимка, записва се
 *    чернова (сайтът още показва старото), публикува се и се потвърждава на картата и на страницата на продукта.
 * 6. „Спри пробването“ и „Върни пробването“ действат веднага.
 * Накрая данните се зареждат наново, за да остане чисто.
 */
import "./env-d";
import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import type { Browser, BrowserContext, Page } from "playwright";
import { sourceCatalog } from "../lib/catalog";
import { CategoryTree, seriesHref } from "../lib/catalog/routes";
import type { Series } from "../lib/catalog/types";

const base = process.env.BASE_URL ?? "http://localhost:3000";
const shots = path.join("screenshots", "admin");
const users = { owner: "u-owner", sales: "u-sales", editor: "u-editor" } as const;
type Role = keyof typeof users;
const ROLES: Role[] = ["owner", "sales", "editor"];

const results: [string, boolean, string?][] = [];
const check = (name: string, ok: boolean, info?: string) => {
  results.push([name, ok, info]);
  console.log(`${ok ? "OK  " : "FAIL"}  ${name}${info ? `  (${info})` : ""}`);
};

function seed() {
  const r = spawnSync(process.execPath, ["--import", "tsx", "--conditions=react-server", "scripts/admin-seed.ts"], { stdio: "pipe", encoding: "utf8" });
  if (r.status !== 0) throw new Error(`admin:seed: ${r.stderr}`);
}

async function ctxFor(browser: Browser, role: Role | null, width: number): Promise<BrowserContext> {
  const phone = width < 700;
  const ctx = await browser.newContext({ viewport: { width, height: phone ? 844 : 900 }, isMobile: phone, hasTouch: phone, locale: "en-US" });
  if (role) await ctx.addCookies([{ name: "m2_admin_dev", value: users[role], url: base }]);
  return ctx;
}

function watchErrors(page: Page, label: string) {
  const errs: string[] = [];
  page.on("pageerror", (e) => errs.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !/Download the React DevTools|favicon/i.test(m.text())) errs.push(m.text());
  });
  return () => check(`${label}: без грешки в страницата`, errs.length === 0, errs.slice(0, 2).join(" | "));
}

const digits = (s: string) => Number.parseInt(s.replace(/\D/g, ""), 10);
const fileOf = (src: string) => encodeURIComponent(src).slice(-40);

async function screenshots(browser: Browser, sample: Series) {
  mkdirSync(shots, { recursive: true });
  const pages: [string, string][] = [
    ["katalog-serii", "/admin/katalog/serii"],
    ["katalog-seria", `/admin/katalog/serii/${sample.slug}?razdel=snimki`],
    ["katalog-kachestvo", "/admin/katalog/kachestvo"],
    ["katalog-probvane", "/admin/vizualizator/produkti"],
    ["katalog-promotsii", "/admin/katalog/tseni"],
  ];
  for (const role of ROLES) {
    for (const width of [1440, 390]) {
      const ctx = await ctxFor(browser, role, width);
      const page = await ctx.newPage();
      const done = watchErrors(page, `${role} ${width}`);
      let worst = 0;
      for (const [name, url] of pages) {
        const res = await page.goto(`${base}${url}`, { waitUntil: "networkidle" });
        if (res?.status() !== 200) check(`${role} ${width}: ${url} се отваря`, false, String(res?.status()));
        await page.waitForTimeout(300);
        await page.screenshot({ path: path.join(shots, `${role}-${name}-${width}.png`), fullPage: true });
        const over = (await page.evaluate("document.documentElement.scrollWidth - innerWidth")) as number;
        if (over > 0) check(`${role} ${width}: ${name} без хоризонтален скрол`, false, `${over}px`);
        worst = Math.max(worst, over);
      }
      check(`${role} ${width}: петте екрана без хоризонтален скрол`, worst <= 0, `${worst}px`);
      done();
      await ctx.close();
    }
  }
}

async function roles(browser: Browser, sample: Series) {
  for (const role of ROLES) {
    const ctx = await ctxFor(browser, role, 1440);
    const page = await ctx.newPage();
    await page.goto(`${base}/admin/katalog/tseni`, { waitUntil: "networkidle" });
    const promoForm = await page.locator("#p-kod").count();
    check(`${role}: форма за промоция ${role === "owner" ? "има" : "няма"}`, (promoForm > 0) === (role === "owner"));
    const stopButtons = await page.locator('input[name="promotsia"]').count();
    check(`${role}: „Спри“ на промоция ${role === "owner" ? "има" : "няма"}`, (stopButtons > 0) === (role === "owner"));

    await page.goto(`${base}/admin/katalog/serii`, { waitUntil: "networkidle" });
    const bulk = await page.locator(".ad-bulk").count();
    check(`${role}: редакция на едро ${role === "sales" ? "няма" : "има"}`, (bulk > 0) === (role !== "sales"));

    await page.goto(`${base}/admin/katalog/serii/${sample.slug}`, { waitUntil: "networkidle" });
    const locked = await page.locator("#f-productType").isDisabled();
    check(`${role}: полетата на сайта са ${role === "sales" ? "само за четене" : "за редакция"}`, locked === (role === "sales"));
    const sourceInputs = await page.locator('[aria-labelledby="h-source"] input, [aria-labelledby="h-source"] select, [aria-labelledby="h-source"] textarea').count();
    check(`${role}: данните от източника нямат полета за писане`, sourceInputs === 0);

    await page.goto(`${base}/admin/vizualizator/produkti`, { waitUntil: "networkidle" });
    const stop = await page.locator('.ad-try-list input[name="kod"]').count();
    check(`${role}: „Спри пробването“ ${role === "sales" ? "няма" : "има"}`, (stop > 0) === (role !== "sales"));
    const brand = await page.locator('[data-brands] select[name="marka"]').count();
    check(`${role}: ограничение на марка ${role === "owner" ? "слага и маха" : "само вижда"}`, (brand > 0) === (role === "owner"));
    const roca = await page.locator('[data-brands] [data-brand="Roca"]').count();
    check(`${role}: Roca е ограничена марка`, roca === 1);
    await ctx.close();
  }
}

async function quality(browser: Browser) {
  const ctx = await ctxFor(browser, "editor", 1440);
  const page = await ctx.newPage();
  await page.goto(`${base}/admin`, { waitUntil: "networkidle" });
  const onDash = await page.$$eval("[data-quality] [data-kind]", (els) => els.map((e) => [e.getAttribute("data-kind"), Number(e.getAttribute("data-count")), e.getAttribute("href")] as const));
  check("табло: броячите за качество са на мястото на „Предстои“", onDash.length === 8, `${onDash.length}`);
  await page.goto(`${base}/admin/katalog/kachestvo`, { waitUntil: "networkidle" });
  const onPage = await page.$$eval(".ad-quality-item", (els) => els.map((e) => [e.getAttribute("data-kind"), Number(e.querySelector("[data-count]")?.getAttribute("data-count"))] as const));
  for (const [kind, count, href] of onDash) {
    await page.goto(`${base}${href}`, { waitUntil: "networkidle" });
    const text = await page.locator(".ad-count").innerText();
    const listed = digits(text.split("от").pop() ?? "0") || 0;
    const same = kind === "drafts" || onPage.find((p) => p[0] === kind)?.[1] === count;
    check(`качество „${kind}“: табло ${count} = екран „Качество“ = списък ${listed}`, listed === count && same);
  }
  // „Поправи следващия“ отваря правилното поле
  await page.goto(`${base}/admin/katalog/kachestvo`, { waitUntil: "networkidle" });
  const fix = page.locator('.ad-quality-item[data-kind="summary"] .ad-btn-primary');
  if (await fix.count()) {
    await fix.click();
    await page.waitForURL(/popravka=summary/);
    const focused = await page.evaluate("document.activeElement && document.activeElement.id");
    check("„Поправи следващия“ отваря серията на полето за описание", focused === "f-summary", String(focused));
    check("редакторът показва кой пропуск се поправя и следващия", (await page.locator(".ad-fixbar").count()) === 1);
  }
  await ctx.close();
}

async function publicLabel(page: Page, href: string) {
  await page.goto(`${base}${href}`, { waitUntil: "networkidle" });
  const label = ((await page.locator(".product-summary .card-type span").first().textContent()) ?? "").trim();
  const image = (await page.locator(".product-images img").first().getAttribute("src")) ?? "";
  return { label, image };
}

async function publicCard(page: Page, series: Series, href: string) {
  await page.goto(`${base}/tarsene?q=${encodeURIComponent(series.name)}`, { waitUntil: "networkidle" });
  // картата на продукта, не връзката към колекцията над резултатите (същият адрес, DECISIONS.md № 139)
  const card = page.locator(`.material-entry a[href="${href}"]`).first();
  await card.waitFor({ timeout: 15_000 }).catch(() => undefined);
  if (!(await card.count())) return null;
  const text = await card.evaluate((a) => (a.closest("article, li, div")?.textContent ?? a.textContent ?? "").replace(/\s+/g, " "));
  const image = await card.evaluate((a) => (a.closest("article, li, div")?.querySelector("img") ?? a.querySelector("img"))?.getAttribute("src") ?? "");
  return { text, image };
}

async function flow(browser: Browser, series: Series, href: string, width: number) {
  const tag = `път ${width}`;
  const variant = series.variants[0];
  const chosen = variant.images[1];
  const newLabel = `Проба ${width}`;
  const staff = await ctxFor(browser, "editor", width);
  const visitor = await ctxFor(browser, null, width);
  const page = await staff.newPage();
  const pub = await visitor.newPage();
  const done = watchErrors(page, tag);

  const before = await publicLabel(pub, href);

  // 1. намиране по код
  await page.goto(`${base}/admin/katalog/serii`, { waitUntil: "networkidle" });
  await page.fill("#f-q", variant.code);
  await page.locator(".ad-filters-catalog button[type=submit]").click();
  await page.waitForURL(/q=/);
  const rows = page.locator(".ad-catalog-list tbody tr");
  check(`${tag}: търсенето по код намира точно една серия`, (await rows.count()) === 1 && (await rows.first().innerText()).includes(series.name), `${await rows.count()}`);
  check(`${tag}: редът показва намерения вариант`, (await page.locator(".ad-code-hit").first().innerText()).includes(variant.code));
  await rows.first().locator(".ad-row-link").click();
  await page.waitForURL(new RegExp(`/admin/katalog/serii/${series.slug}`));

  // 2. етикет → чернова
  await page.fill("#f-productType", newLabel);
  await page.locator('[aria-labelledby="h-site"] button[type=submit]').click();
  await page.locator("[data-draft]").waitFor();
  check(`${tag}: черновата показва промяната на етикета`, (await page.locator("[data-draft]").innerText()).includes(newLabel));

  // 3. главна снимка → чернова
  await page.goto(`${base}/admin/katalog/serii/${series.slug}?razdel=snimki&variant=${encodeURIComponent(variant.code)}`, { waitUntil: "networkidle" });
  await page.locator(`input[name="primary.${variant.code}"][value="1"]`).check();
  await page.locator('[aria-labelledby="h-images"] form.ad-form button[type=submit], [aria-labelledby="h-images"] form:not([method=get]) button[type=submit]').first().click();
  await page.locator('.ad-image[data-primary] input[value="1"]').waitFor();
  check(`${tag}: втората снимка е отбелязана като главна в черновата`, true);

  // 4. сайтът още показва старото
  const still = await publicLabel(pub, href);
  check(`${tag}: черновата не е на сайта (етикет и снимка са старите)`, still.label === before.label && still.image === before.image, `${still.label}`);

  // 5. преглед на черновата с истинската карта
  await page.goto(`${base}/admin/katalog/serii/${series.slug}/pregled`, { waitUntil: "networkidle" });
  check(`${tag}: прегледът показва картата с новия етикет`, ((await page.locator(".ad-preview-card").textContent()) ?? "").includes(newLabel));
  const frame = page.frameLocator(".ad-preview-frame");
  check(`${tag}: прегледът показва страницата на продукта с новия етикет`, ((await frame.locator(".product-summary .card-type span").first().textContent()) ?? "").trim() === newLabel);

  // 6. публикуване
  await page.goto(`${base}/admin/katalog/serii/${series.slug}`, { waitUntil: "networkidle" });
  await page.locator("[data-draft] .ad-btn-primary").click();
  await page.locator(".ad-saved").waitFor();
  check(`${tag}: „Публикувай“ потвърждава и черновата изчезва`, (await page.locator("[data-draft]").count()) === 0);

  // 7. страницата на продукта и картата на сайта
  const after = await publicLabel(pub, href);
  check(`${tag}: страницата на продукта показва новия етикет`, after.label === newLabel, after.label);
  check(`${tag}: страницата на продукта води с избраната снимка`, decodeURIComponent(after.image).includes(chosen) || after.image.includes(fileOf(chosen)), after.image.slice(0, 90));
  const title = ((await pub.locator("h1").first().textContent()) ?? "").trim();
  check(`${tag}: името от източника е същото`, title === series.name, title);
  const card = await publicCard(pub, series, href);
  check(`${tag}: картата в търсенето показва новия етикет`, !!card && card.text.includes(newLabel), card?.text.slice(0, 80));
  check(`${tag}: картата води с избраната снимка`, !!card && (decodeURIComponent(card.image).includes(chosen) || card.image.includes(fileOf(chosen))), card?.image.slice(0, 90));
  done();
  await staff.close();
  await visitor.close();
}

async function tryStop(browser: Browser) {
  const ctx = await ctxFor(browser, "editor", 1440);
  const page = await ctx.newPage();
  await page.goto(`${base}/admin/vizualizator/produkti?sastoyanie=allowed&povarhnost=floor`, { waitUntil: "networkidle" });
  const row = page.locator('.ad-try-list tbody tr[data-try-state="allowed"]').first();
  const code = (await row.getAttribute("data-code")) ?? "";
  const allowedBefore = digits(await page.locator('[data-try-filter="allowed"]').innerText());
  await row.locator('input[name="prichina"]').fill("проверка");
  await row.locator("button[type=submit]").click();
  await page.locator(`.ad-try-list tr[data-code="${code}"]`).waitFor({ state: "detached" });
  const allowedAfter = digits(await page.locator('[data-try-filter="allowed"]').innerText());
  check("„Спри пробването“ действа веднага: вариантът излиза от допуснатите", allowedAfter === allowedBefore - 1, `${allowedBefore} → ${allowedAfter}`);
  await page.goto(`${base}/admin/vizualizator/produkti?sastoyanie=stopped&q=${encodeURIComponent(code)}`, { waitUntil: "networkidle" });
  const stopped = page.locator(`.ad-try-list tr[data-code="${code}"]`);
  check("спреният вариант е в „Спрени“ с причината и кой го е спрял", (await stopped.innerText()).includes("проверка") && (await stopped.innerText()).includes("Петър Тестов"));
  await stopped.locator("button[type=submit]").click();
  await stopped.waitFor({ state: "detached" });
  check("„Върни пробването“ го връща при допуснатите", true);
  await ctx.close();
}

async function main() {
  const { chromium } = await import("playwright");
  seed();
  const all = await sourceCatalog.listSeries({ sectionId: "floors" });
  const tree = new CategoryTree(await sourceCatalog.categories());
  // серии, които примерните данни не пипат: първият вариант има код и поне две снимки
  const picks = all.filter((s) => s.variants[0]?.code && s.variants[0].images.length >= 2 && s.variants[0].images[0] !== s.variants[0].images[1]).slice(8, 10);
  if (picks.length < 2) throw new Error("няма подходящи серии за проверката");
  const browser = await chromium.launch();
  try {
    await screenshots(browser, all.find((s) => s.variants.some((v) => v.images.length >= 2))!);
    await roles(browser, picks[0]);
    await quality(browser);
    await flow(browser, picks[0], seriesHref(picks[0], tree), 1440);
    await flow(browser, picks[1], seriesHref(picks[1], tree), 390);
    await tryStop(browser);
  } finally {
    await browser.close();
    seed();
  }
  const bad = results.filter((r) => !r[1]);
  console.log(`\n${results.length - bad.length} от ${results.length} проверки минаха. Скрийншоти: ${shots}`);
  if (bad.length) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
