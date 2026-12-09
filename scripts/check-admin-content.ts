/**
 * Проверка на раздел „Съдържание и SEO“ на панела в локален режим (сайтът трябва да върви: `npm run dev`).
 * Употреба: npm run check:admin-content   (BASE_URL по подразбиране http://localhost:3000)
 *
 * 1. Зарежда наново примерните данни (`npm run admin:seed`).
 * 2. Скрийншоти по роля на всички нови екрани, 1440 и 390 → screenshots/admin/ (`<роля>-sadarzhanie-…`).
 * 3. Какво вижда всяка роля: продажбите само четат; редакторът няма бутон „Публикувай“ за факти и пренасочвания.
 * 4. Целият път като редактор: страница („Услуги“), въпрос и работно време на шоурума. За всяко: чернова (сайтът
 *    още показва старото), публикуване, после потвърждение на сайта на 1440 и на 390. Работното време се проверява
 *    с управляем часовник в браузъра: изключение „затворено“ за делничен ден сменя надписа „Отворено сега“.
 * 5. „Провери връзките“ и „Обнови картата“ като собственик: резултатът се записва и се вижда.
 * Накрая данните се зареждат наново, за да остане чисто.
 */
import "./env-d";
import { spawnSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import type { Browser, BrowserContext, Page } from "playwright";
import { addDays, sofiaIso, sofiaMoment } from "../lib/content/hours";

const base = process.env.BASE_URL ?? "http://localhost:3000";
const shots = path.join("screenshots", "admin");
const users = { owner: "u-owner", sales: "u-sales", editor: "u-editor" } as const;
type Role = keyof typeof users;
const ROLES: Role[] = ["owner", "editor", "sales"];
const WIDTHS = [1440, 390];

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

async function pageFor(ctx: BrowserContext): Promise<Page> {
  const page = await ctx.newPage();
  page.setDefaultTimeout(90_000);
  page.setDefaultNavigationTimeout(120_000);
  return page;
}

/** Страницата е заредена, включително прегледите в рамки (панелът ги показва на 390 и 1440) */
async function settle(page: Page) {
  // рамките се зареждат, когато стигнат до екрана (loading="lazy"): показва ги една по една и чака съдържанието
  for (const frame of await page.locator("iframe").all()) await frame.scrollIntoViewIfNeeded().catch(() => null);
  await page
    .waitForFunction(() => [...document.querySelectorAll("iframe")].every((f) => f.contentDocument?.URL !== "about:blank" && f.contentDocument?.readyState === "complete"), undefined, { timeout: 90_000 })
    .catch(() => null);
  await page.evaluate("window.scrollTo(0, 0)");
  // в разработка първото отваряне се сглобява бавно: изчаква и хидратацията, преди скрийншот или клик
  await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => null);
  await page.waitForTimeout(400);
}

async function open(page: Page, url: string) {
  const res = await page.goto(url, { waitUntil: "load" });
  await settle(page);
  return res;
}
function watchErrors(page: Page, label: string) {
  const errs: string[] = [];
  page.on("pageerror", (e) => errs.push(`${page.url()}: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error" && !/Download the React DevTools|favicon/i.test(m.text())) errs.push(`${m.location().url}: ${m.text().slice(0, 300)}`);
  });
  return () => check(`${label}: без грешки в страницата`, errs.length === 0, errs.slice(0, 2).join(" | "));
}

const SCREENS: [string, string][] = [
  ["tablo", "/admin"],
  ["sadarzhanie-nachalna", "/admin/sadarzhanie/nachalna"],
  ["sadarzhanie-stranitsi", "/admin/sadarzhanie/stranitsi"],
  ["sadarzhanie-stranitsa", "/admin/sadarzhanie/stranitsi/uslugi"],
  ["sadarzhanie-vaprosi", "/admin/sadarzhanie/stranitsi/vaprosi"],
  ["sadarzhanie-blog", "/admin/sadarzhanie/blog"],
  ["sadarzhanie-statia", "/admin/sadarzhanie/blog/post-43"],
  ["sadarzhanie-obekti", "/admin/sadarzhanie/obekti"],
  ["sadarzhanie-obekt", "/admin/sadarzhanie/obekti/showroom"],
  ["sadarzhanie-poseshtenie", "/admin/sadarzhanie/obekti/showroom/poseshtenie"],
  ["sadarzhanie-firma", "/admin/nastroyki/firma"],
  ["sadarzhanie-praven-tekst", "/admin/nastroyki/firma/obshti-uslovia"],
  ["sadarzhanie-seo", "/admin/seo/zaglavia"],
  ["sadarzhanie-seo-stranitsa", "/admin/seo/zaglavia?put=%2Fuslugi"],
  ["sadarzhanie-adresi", "/admin/seo/adresi"],
  ["sadarzhanie-adres", "/admin/seo/adresi?ot=%2Fbg%2F38%2Flaminat.htm"],
  ["sadarzhanie-karta", "/admin/seo/karta"],
];

async function screenshots(browser: Browser) {
  mkdirSync(shots, { recursive: true });
  for (const role of ROLES) {
    for (const width of WIDTHS) {
      const ctx = await ctxFor(browser, role, width);
      const page = await pageFor(ctx);
      const done = watchErrors(page, `екрани ${role} ${width}`);
      let worst = 0;
      for (const [name, url] of SCREENS) {
        const res = await open(page, `${base}${url}`);
        if (res?.status() !== 200) check(`${role} ${width}: ${url} се отваря`, false, String(res?.status()));
        await page.waitForTimeout(300);
        await page.screenshot({ path: path.join(shots, `${role}-${name}-${width}.png`), fullPage: true, caret: "initial" });
        const over = (await page.evaluate("document.documentElement.scrollWidth - innerWidth")) as number;
        worst = Math.max(worst, over);
      }
      check(`${role} ${width}: ${SCREENS.length} екрана без хоризонтален скрол`, worst <= 0, `+${worst}px`);
      done();
      await ctx.close();
    }
  }
}

async function roles(browser: Browser) {
  const ctx = await ctxFor(browser, "sales", 1440);
  const page = await pageFor(ctx);
  await open(page, `${base}/admin/sadarzhanie/stranitsi/uslugi`);
  check("продажбите: страницата се чете, но полетата са заключени и няма бутони", (await page.locator("fieldset.ad-plain[disabled]").count()) === 1 && (await page.locator('button[name="op"]').count()) === 0);
  for (const url of ["/admin/seo/adresi", "/admin/nastroyki/firma"]) {
    await open(page, `${base}${url}`);
    check(`продажбите: ${url} е затворен`, (await page.locator("h1").innerText()).includes("Нямате достъп"));
  }
  await ctx.close();

  const ed = await ctxFor(browser, "editor", 1440);
  const p2 = await pageFor(ed);
  await open(p2, `${base}/admin/nastroyki/firma`);
  check("редакторът: фактите нямат бутон „Публикувай“, само предложение", (await p2.locator('button[name="op"][value="publish"]').count()) === 0 && (await p2.locator('button[name="op"][value="draft"]').count()) === 1);
  await open(p2, `${base}/admin/sadarzhanie/obekti/showroom/poseshtenie`);
  check("редакторът: „Как да ни намерите“ няма бутон „Публикувай“, само предложение", (await p2.locator('button[name="op"][value="publish"]').count()) === 0 && (await p2.locator('button[name="op"][value="draft"]').count()) === 1);
  await open(p2, `${base}/admin/seo/adresi?ot=%2Fbg%2F38%2Flaminat.htm`);
  check("редакторът: пренасочването няма бутон „Публикувай“, само предложение", (await p2.locator('button[name="op"][value="publish"]').count()) === 0 && (await p2.locator('button[name="op"][value="draft"]').count()) === 1);
  await open(p2, `${base}/admin/sadarzhanie/stranitsi/uslugi`);
  check("редакторът: страницата има „Запази черновата“ и „Публикувай“", (await p2.locator('button[name="op"][value="publish"]').count()) === 1);
  await ed.close();
}

/** Запис през формата: op = draft | publish; чака съобщението от сървъра */
async function submit(page: Page, op: "draft" | "publish") {
  const form = page.locator("form.ad-doc-form");
  const status = form.locator('[role="status"], [role="alert"]').last();
  const before = (await status.count()) ? (await status.innerText()).trim() : "";
  await form.locator(`button[name="op"][value="${op}"]`).click();
  // новото съобщение от сървъра (след чернова идва „Публикувано“, затова текстът се сменя)
  await page.waitForFunction(
    (prev) => {
      const el = [...document.querySelectorAll('form.ad-doc-form [role="status"], form.ad-doc-form [role="alert"]')].pop();
      return !!el && el.textContent!.trim() !== prev && !document.querySelector('form.ad-doc-form button[aria-busy="true"]');
    },
    before,
    { timeout: 90_000 },
  );
  return (await status.innerText()).trim();
}

async function publicText(browser: Browser, url: string, width: number, read: (page: Page) => Promise<string>, clock?: Date) {
  const ctx = await ctxFor(browser, null, width);
  const page = await pageFor(ctx);
  if (clock) await page.clock.setFixedTime(clock);
  await open(page, `${base}${url}`);
  const text = await read(page);
  await ctx.close();
  return text;
}

async function flowPage(browser: Browser, stamp: string) {
  const marker = `Проверка ${stamp}`;
  const label = (page: Page) => page.locator(".us-hero .fx-label").first().evaluate((el) => el.textContent ?? "");
  const ctx = await ctxFor(browser, "editor", 1440);
  const page = await pageFor(ctx);
  const done = watchErrors(page, "страница");
  await open(page, `${base}/admin/sadarzhanie/stranitsi/uslugi`);
  await page.getByLabel("Малък надпис над заглавието", { exact: true }).first().fill(marker);
  const saved = await submit(page, "draft");
  check("страница: черновата е запазена", saved.includes("Черновата е запазена"), saved);
  check("страница: черновата не е на сайта", !(await publicText(browser, "/uslugi", 1440, label)).includes(marker));
  const pub = await submit(page, "publish");
  check("страница: публикувано от редактора", pub.includes("Публикувано"), pub);
  for (const w of WIDTHS) check(`страница: новият надпис е на сайта на ${w}`, (await publicText(browser, "/uslugi", w, label)).includes(marker));
  await settle(page);
  check("страница: версията е в историята", (await page.locator(".ad-history li").count()) >= 1);
  done();
  await ctx.close();
}

async function flowFaq(browser: Browser, stamp: string) {
  const question = `Може ли да дойда без предварителна уговорка? (${stamp})`;
  const faq = (page: Page) => page.locator(".pg-faq").evaluate((el) => el.textContent ?? "").catch(() => "");
  const ctx = await ctxFor(browser, "editor", 390);
  const page = await pageFor(ctx);
  const done = watchErrors(page, "въпрос");
  await open(page, `${base}/admin/sadarzhanie/stranitsi/vaprosi`);
  await page.getByLabel("Въпрос", { exact: true }).first().fill(question);
  const saved = await submit(page, "draft");
  check("въпрос: черновата е запазена (на 390)", saved.includes("Черновата е запазена"), saved);
  check("въпрос: черновата не е на сайта", !(await publicText(browser, "/uslugi", 390, faq)).includes(question));
  const pub = await submit(page, "publish");
  check("въпрос: публикуван от редактора", pub.includes("Публикувано"), pub);
  for (const w of WIDTHS) check(`въпрос: новият въпрос е на „Услуги“ на ${w}`, (await publicText(browser, "/uslugi", w, faq)).includes(question));
  done();
  await ctx.close();
}

/** Следващият делничен ден (сряда), поне три дни напред по софийско време */
function nextWednesday(): string {
  let d = addDays(sofiaMoment(new Date()).date, 3);
  while (new Date(`${d}T12:00:00Z`).getUTCDay() !== 3) d = addDays(d, 1);
  return d;
}

/** Телефонът в лентата долу на телефон идва от обекта в панела: чернова не го сменя, публикуването го сменя веднага */
async function flowPhone(browser: Browser) {
  const bar = (page: Page) => page.locator(".m-bar a[href^='tel:']").first().getAttribute("href").then((h) => h ?? "");
  const test = "+359 885 00 01 02"; // измислен номер за проверката
  const ctx = await ctxFor(browser, "editor", 1440);
  const page = await pageFor(ctx);
  const done = watchErrors(page, "телефон в лентата");
  await open(page, `${base}/admin/sadarzhanie/obekti/showroom`);
  const input = page.locator("form.ad-doc-form input[type='tel']").first();
  const original = await input.inputValue();
  const before = await publicText(browser, "/podove", 390, bar);
  check("лентата: телефонът е този на обекта в панела", before === `tel:${original.replace(/[^\d+]/g, "")}`, `${before} / ${original}`);
  await input.fill(test);
  const saved = await submit(page, "draft");
  check("лентата: черновата с новия телефон е запазена", saved.includes("Черновата е запазена"), saved);
  check("лентата: черновата не сменя телефона на сайта", (await publicText(browser, "/podove", 390, bar)) === before);
  const pub = await submit(page, "publish");
  check("лентата: публикувано", pub.includes("Публикувано"), pub);
  for (const url of ["/podove", "/", "/blog"]) {
    const after = await publicText(browser, url, 390, bar);
    check(`лентата: новият телефон е на ${url} веднага след публикуването`, after === "tel:+359885000102", after);
  }
  const hero = await publicText(browser, "/shourum", 390, (p) => p.locator("main a[href^='tel:']").first().getAttribute("href").then((h) => h ?? ""));
  check("лентата: „Шоурум“ чете същия телефон", hero === "tel:+359885000102", hero);
  done();
  await ctx.close();
}

/** Нова статия: черновата я няма на сайта; след „Публикувай“ е в блога и на своя адрес при първото отваряне */
async function flowPost(browser: Browser, stamp: string) {
  const title = `Проверка на публикуването ${stamp}`;
  const slug = `proverka-${stamp.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}`.slice(0, 60).replace(/-+$/, "");
  const list = (page: Page) => page.locator("main").innerText();
  const ctx = await ctxFor(browser, "editor", 1440);
  const page = await pageFor(ctx);
  const done = watchErrors(page, "нова статия");
  await open(page, `${base}/admin/sadarzhanie/blog/nova`);
  const form = page.locator("form.ad-doc-form");
  await form.getByLabel("Заглавие", { exact: true }).first().fill(title);
  await form.getByLabel("Адрес", { exact: true }).fill(slug);
  await form.getByLabel("Увод", { exact: true }).fill("Измислен текст за проверката.");
  await form.getByLabel("Текст", { exact: true }).fill("<p>Измислен текст за проверката на публикуването.</p>");
  const saved = await submit(page, "draft");
  check("статия: черновата е запазена", saved.includes("Черновата е запазена"), saved);
  check("статия: черновата я няма в блога", !(await publicText(browser, "/blog", 1440, list)).includes(title));
  const draftStatus = await publicText(browser, `/blog/${slug}`, 1440, async (p) => String((await p.request.get(`${base}/blog/${slug}`)).status()));
  check("статия: адресът на черновата дава 404", draftStatus === "404", draftStatus);
  const pub = await submit(page, "publish");
  check("статия: публикувана", pub.includes("Публикувано"), pub);
  for (const w of WIDTHS) check(`статия: в блога веднага след публикуването на ${w}`, (await publicText(browser, "/blog", w, list)).includes(title));
  const own = await publicText(browser, `/blog/${slug}`, 390, (p) => p.locator("h1").first().innerText());
  check("статия: отваря се на своя адрес", own.includes(title), own);
  done();
  await ctx.close();
}

async function flowHours(browser: Browser, stamp: string) {
  const day = nextWednesday();
  const clock = new Date(sofiaIso(day, "12:00"));
  const status = async (page: Page) => {
    const el = page.locator(".sr-status[data-open]").first();
    await el.waitFor();
    return `${await el.getAttribute("data-open")}|${await el.innerText()}`;
  };
  const before = await publicText(browser, "/shourum", 1440, status, clock);
  check(`работно време: по график в ${day} 12:00 е отворено (управляем часовник)`, before.startsWith("true|"), before);

  const ctx = await ctxFor(browser, "editor", 1440);
  const page = await pageFor(ctx);
  const done = watchErrors(page, "работно време");
  const editor = `${base}/admin/sadarzhanie/obekti/showroom`;
  await open(page, editor);
  await page.getByRole("button", { name: "Добави изключение" }).click();
  const item = page.locator(".ad-list-item").last();
  await item.getByLabel("Дата", { exact: true }).fill(day);
  await item.getByLabel("Причина (вижда се само тук)").fill(`Инвентаризация ${stamp}`);
  const saved = await submit(page, "draft");
  check("работно време: черновата с изключението е запазена", saved.includes("Черновата е запазена"), saved);
  await open(page, `${editor}?data=${day}&chas=12:00`);
  const preview = page.getByTestId("client-view").locator("strong[data-open]");
  check("работно време: прегледът в панела за датата казва „затворено“", (await preview.getAttribute("data-open")) === "false", await preview.innerText());
  const draftPublic = await publicText(browser, "/shourum", 1440, status, clock);
  check("работно време: черновата не стига до сайта", draftPublic.startsWith("true|"), draftPublic);
  const pub = await submit(page, "publish");
  check("работно време: публикувано от редактора", pub.includes("Публикувано"), pub);
  for (const w of WIDTHS) {
    const after = await publicText(browser, "/shourum", w, status, clock);
    check(`работно време: на сайта в ${day} 12:00 е „затворено“ на ${w}`, after.startsWith("false|"), after);
  }
  const other = await publicText(browser, "/shourum", 1440, status, new Date(sofiaIso(addDays(day, 1), "12:00")));
  check("работно време: на следващия ден отново е по график", other.startsWith("true|"), other);
  const contacts = await publicText(browser, "/kontakti", 390, status, clock);
  check("работно време: „Контакти“ чете същото (390)", contacts.startsWith("false|"), contacts);
  done();
  await ctx.close();
}

async function checks(browser: Browser) {
  const ctx = await ctxFor(browser, "owner", 1440);
  const page = await pageFor(ctx);
  const done = watchErrors(page, "проверки");
  const external: string[] = [];
  page.on("request", (r) => {
    if (!r.url().startsWith(base) && !r.url().startsWith("data:")) external.push(r.url());
  });
  const run = async (url: string, button: string) => {
    await open(page, `${base}${url}`);
    const t0 = Date.now();
    const form = page.locator("form.ad-form-inline", { has: page.getByRole("button", { name: button }) });
    await form.getByRole("button", { name: button }).click();
    const out = form.locator('[role="status"], [role="alert"]');
    await out.waitFor({ timeout: 240_000 });
    return { text: (await out.innerText()).trim(), ms: Date.now() - t0 };
  };
  const links = await run("/admin/seo/adresi", "Провери връзките");
  check("„Провери връзките“ минава и записва резултат", links.text.length > 0, `${links.text} · ${Math.round(links.ms / 1000)} s`);
  await page.reload({ waitUntil: "load" });
  await settle(page);
  const problems = page.getByTestId("link-problems");
  const rows = (await problems.count()) ? await problems.locator("tbody tr").count() : 0;
  const found = Number(/Проблеми: (\d+)/.exec(links.text)?.[1] ?? 0);
  check("„Провери връзките“: проблемите от проверката са в таблицата", rows === Math.min(found, 200), `${found} проблема, ${rows} реда`);
  const sm = await run("/admin/seo/karta", "Провери картата");
  check("картата на сайта: проверката минава", sm.text.length > 0, sm.text);
  await page.reload({ waitUntil: "load" });
  await settle(page);
  const n = Number.parseInt((await page.getByTestId("sitemap-count").innerText()).replace(/\D/g, ""), 10);
  check("картата на сайта: броят адреси се вижда", n > 100, String(n));
  check("проверките не пращат заявки извън сайта", external.length === 0, external.slice(0, 2).join(" "));
  done();
  await ctx.close();
}

async function main() {
  const { chromium } = await import("playwright");
  seed();
  const stamp = Date.now().toString(36);
  const browser = await chromium.launch();
  try {
    await screenshots(browser);
    await roles(browser);
    await flowPage(browser, stamp);
    await flowFaq(browser, stamp);
    await flowHours(browser, stamp);
    await flowPhone(browser);
    await flowPost(browser, stamp);
    await checks(browser);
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
