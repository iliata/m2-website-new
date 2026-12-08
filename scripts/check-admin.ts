/**
 * Проверка на панела в локален режим (сайтът трябва да върви: `npm run dev`).
 * Употреба: npm run check:admin   (BASE_URL по подразбиране http://localhost:3000)
 *
 * 1. Зарежда наново примерните данни на панела (`npm run admin:seed`). Запитванията не се пипат: те са истинските
 *    записи от формите на сайта и тази проверка само ги чете.
 * 2. Скрийншоти по роля: табло и списък „Запитвания“; 1440 и 390 → screenshots/admin/.
 * 3. Менюто по роля: един-единствен раздел „Запитвания“, който води към списъка от формите на сайта.
 * 4. Старият адрес /admin/zapitvania (и адресите под него) пренасочва към новия списък; износът вече го няма.
 * 5. Отказ за редактора при пряк адрес; без вход панелът води към входа.
 * 6. Брояч, който не се зарежда: „Не успяхме да заредим“ и „Опитай отново“, не нула.
 * 7. Менюто на телефон и клавиатурата стигат до списъка.
 *
 * Работата по запитване (поемане, отговорник, срок, статус, журнал) се проверява с измислени запитвания в
 * `npm run check:admin-agent`, за да не се пишат тестови промени в истинските запитвания от разработката.
 * Накрая данните на панела се зареждат наново, за да остане чисто.
 */
import "./env-d";
import { spawnSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Browser, BrowserContext, Page } from "playwright";

const base = process.env.BASE_URL ?? "http://localhost:3000";
const shots = path.join("screenshots", "admin");
const inquiryDir = path.dirname(process.env.INQUIRY_LOCAL_STORE || path.join(".admin-local", "inquiries.json"));
const users = { owner: "u-owner", sales: "u-sales", editor: "u-editor" } as const;
type Role = keyof typeof users;
const LIST = "/admin/agent/zapitvania";

const results: [string, boolean, string?][] = [];
const check = (name: string, ok: boolean, info?: string) => {
  results.push([name, ok, info]);
  console.log(`${ok ? "OK  " : "FAIL"}  ${name}${info ? `  (${info})` : ""}`);
};

function seed() {
  const r = spawnSync(process.execPath, ["--import", "tsx", "--conditions=react-server", "scripts/admin-seed.ts"], { stdio: "pipe", encoding: "utf8" });
  if (r.status !== 0) throw new Error(`admin:seed: ${r.stderr}`);
}

async function ctxFor(browser: Browser, role: Role, width: number): Promise<BrowserContext> {
  const phone = width < 700;
  const ctx = await browser.newContext({
    viewport: { width, height: phone ? 844 : 900 },
    isMobile: phone,
    hasTouch: phone,
    locale: "en-US",
  });
  await ctx.addCookies([{ name: "m2_admin_dev", value: users[role], url: base }]);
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

/** Tab, докато фокусът стигне до елемент, за който `match` е вярно */
async function tabTo(page: Page, match: string, max = 60): Promise<boolean> {
  for (let i = 0; i < max; i++) {
    await page.keyboard.press("Tab");
    const hit = await page.evaluate(`(() => { const el = document.activeElement; return !!el && (${match}); })()`);
    if (hit) return true;
  }
  return false;
}

async function screenshots(browser: Browser) {
  mkdirSync(shots, { recursive: true });
  for (const role of ["owner", "sales", "editor"] as Role[]) {
    for (const width of [1440, 390]) {
      const ctx = await ctxFor(browser, role, width);
      const page = await ctx.newPage();
      const done = watchErrors(page, `${role} ${width}`);
      for (const [name, url] of [
        ["nachalo", "/admin"],
        ["zapitvania", LIST],
      ]) {
        await page.goto(`${base}${url}`, { waitUntil: "networkidle" });
        await page.waitForTimeout(300);
        await page.screenshot({ path: path.join(shots, `${role}-${name}-${width}.png`), fullPage: true });
        const overflow = (await page.evaluate("document.documentElement.scrollWidth - innerWidth")) as number;
        check(`${role} ${width} ${name}: без хоризонтален скрол`, overflow <= 0, `${overflow}px`);
      }
      done();
      await ctx.close();
    }
  }
}

async function menusAndDenials(browser: Browser) {
  const expect: Record<Role, { has: string[]; not: string[] }> = {
    owner: { has: ["Начало", "Запитвания", "Състояние на агента", "Серии и варианти", "Журнал", "Екип"], not: ["Запитвания от сайта"] },
    sales: { has: ["Начало", "Запитвания"], not: ["Запитвания от сайта", "Състояние на агента", "Журнал", "Екип", "Адреси и пренасочвания"] },
    editor: { has: ["Начало", "Серии и варианти", "Адреси и пренасочвания"], not: ["Запитвания", "Запитвания от сайта", "Състояние на агента", "Журнал"] },
  };
  for (const role of ["owner", "sales", "editor"] as Role[]) {
    const ctx = await ctxFor(browser, role, 1440);
    const page = await ctx.newPage();
    await page.goto(`${base}/admin`, { waitUntil: "networkidle" });
    const links = (await page.locator(".ad-nav a").allInnerTexts()).map((s) => s.replace(/\s*\(Предстои\)/, "").trim());
    const ok = expect[role].has.every((x) => links.includes(x)) && expect[role].not.every((x) => !links.includes(x));
    check(`меню на ${role}: ${links.length} връзки, точно позволените`, ok, ok ? undefined : links.join(", "));

    if (role !== "editor") {
      const inquiryLinks = page.locator(".ad-nav a", { hasText: "Запитвания" });
      check(`меню на ${role}: един раздел „Запитвания“, към списъка от сайта`, (await inquiryLinks.count()) === 1 && (await inquiryLinks.first().getAttribute("href")) === LIST);
      // старите адреси пренасочват към единствения списък
      for (const old of ["/admin/zapitvania", "/admin/zapitvania/Z-2026-000110", "/admin/zapitvania?status=new"]) {
        await page.goto(`${base}${old}`, { waitUntil: "networkidle" });
        const at = new URL(page.url());
        check(`${role}: старият адрес ${old} пренасочва към „Запитвания“`, at.pathname === LIST && (await page.locator("h1").innerText()) === "Запитвания", at.pathname);
      }
      const csv = await page.request.get(`${base}/api/admin/zapitvania/csv`);
      check(`${role}: старият износ вече го няма (404)`, csv.status() === 404, `${csv.status()}`);
      await page.goto(`${base}/admin`, { waitUntil: "networkidle" });
      const counters = await page.locator("[data-inquiry-counters] .ad-stat-label").allInnerTexts();
      const want = role === "owner" ? ["Нови без отговорник", "Просрочени"] : ["Нови без отговорник", "Просрочени", "Моите в работа"];
      check(`табло на ${role}: броячите на запитванията`, counters.join("|") === want.join("|"), counters.join("|"));
      const hrefs = await page.locator("[data-inquiry-counters] a.ad-stat").evaluateAll((els) => els.map((el) => el.getAttribute("href") ?? ""));
      check(`табло на ${role}: броячите водят към списъка с филтър`, hrefs.length === want.length && hrefs.every((h) => h.startsWith(`${LIST}?`)) && hrefs.some((h) => h.includes("prosrocheni=1")), hrefs.join(" "));
      if (role === "owner") check("табло на собственика: таблицата „Екипът“ с двамата, които работят по запитвания", (await page.locator("[data-team] tbody tr").count()) === 2);
    } else {
      for (const url of ["/admin/zapitvania", LIST, `${LIST}/00000000-0000-4000-8000-000000000001`, "/admin/nastroyki/zhurnal"]) {
        const res = await page.goto(`${base}${url}`, { waitUntil: "networkidle" });
        const html = await page.content();
        check(`редактор, пряк адрес ${url}: отказ, без данни`, !!res && html.includes("Нямате достъп") && (await page.locator("table.ad-list").count()) === 0);
      }
      await page.goto(`${base}/admin`, { waitUntil: "networkidle" });
      check("табло на редактора: без броячи на запитванията", (await page.locator("[data-inquiry-counters]").count()) === 0);
    }
    await ctx.close();
  }
  // без вход: към входа
  const anon = await browser.newContext();
  const p = await anon.newPage();
  for (const url of [LIST, "/admin/zapitvania"]) {
    await p.goto(`${base}${url}`, { waitUntil: "networkidle" });
    check(`без вход: ${url} води към входа`, p.url().endsWith("/admin/vhod"));
  }
  // входът през екрана
  await p.getByRole("button", { name: /Мария Пробна/ }).click();
  await p.waitForURL(`${base}/admin`);
  check("вход през екрана: продажбите стигат до таблото", (await p.locator("h1").innerText()).includes("Начало"));
  await anon.close();
}

async function failedCounter(browser: Browser) {
  const flag = path.join(inquiryDir, "fail-admin-list");
  mkdirSync(inquiryDir, { recursive: true });
  writeFileSync(flag, "");
  const ctx = await ctxFor(browser, "owner", 1440);
  const page = await ctx.newPage();
  try {
    await page.goto(`${base}/admin`, { waitUntil: "networkidle" });
    const failed = page.locator(".ad-stat-failed");
    const n = await failed.count();
    check("брояч със грешка: „Не успяхме да заредим“ и „Опитай отново“, не нула", n >= 2 && (await failed.first().innerText()).includes("Опитай отново"), `${n} брояча`);
    rmSync(flag, { force: true });
    await failed.first().getByRole("button", { name: "Опитай отново" }).click();
    await page.waitForFunction(() => document.querySelectorAll(".ad-stat-failed").length === 0, null, { timeout: 10_000 });
    check("„Опитай отново“ зарежда числото", (await page.locator("[data-inquiry-counters] a.ad-stat").count()) >= 2);
  } finally {
    rmSync(flag, { force: true });
    await ctx.close();
  }
}

async function keyboardAndPhone(browser: Browser) {
  // 1440, само с клавиатурата: от таблото до списъка и до филтрите
  const desk = await ctxFor(browser, "sales", 1440);
  const page = await desk.newPage();
  const done = watchErrors(page, "клавиатура 1440");
  await page.goto(`${base}/admin`, { waitUntil: "networkidle" });
  check("1440 клавиатура: стига до „Запитвания“ в менюто", await tabTo(page, `el.tagName === "A" && el.closest(".ad-nav") && el.textContent?.trim() === "Запитвания"`));
  await page.keyboard.press("Enter");
  await page.waitForURL(`**${LIST}`);
  check("1440 клавиатура: списъкът се отваря", (await page.locator("h1").innerText()) === "Запитвания");
  check("1440 клавиатура: стига до филтъра „Отговорник“", await tabTo(page, `el.tagName === "SELECT" && el.name === "otgovornik"`));
  check("1440 клавиатура: стига до „Само просрочените“", await tabTo(page, `el.getAttribute("type") === "checkbox" && el.name === "prosrocheni"`, 10));
  await page.keyboard.press("Space");
  check("1440 клавиатура: стига до „Покажи“", await tabTo(page, `el.textContent?.trim() === "Покажи"`, 10));
  await page.keyboard.press("Enter");
  await page.waitForURL(/prosrocheni=1/);
  check("1440 клавиатура: филтърът „Само просрочените“ е в адреса", true);
  done();
  await desk.close();

  // 390: менюто на телефон
  const phone = await ctxFor(browser, "sales", 390);
  const p = await phone.newPage();
  const phoneDone = watchErrors(p, "телефон 390");
  await p.goto(`${base}/admin`, { waitUntil: "networkidle" });
  const menu = p.getByRole("button", { name: "Меню" });
  await menu.tap();
  await p.waitForTimeout(400);
  check("390: менюто се отваря с бутона", await p.locator(".ad-side").isVisible());
  await p.keyboard.press("Escape");
  await p.waitForTimeout(400);
  check("390: Escape затваря менюто", !(await p.locator("#ad-side .ad-nav").isVisible()));
  await menu.tap();
  await p.locator(".ad-nav").getByRole("link", { name: "Запитвания", exact: true }).tap();
  await p.waitForURL(`**${LIST}`);
  check("390: от менюто до списъка", (await p.locator("h1").innerText()) === "Запитвания");
  const overflow = (await p.evaluate("document.documentElement.scrollWidth - innerWidth")) as number;
  check("390: без хоризонтален скрол в списъка", overflow <= 0, `${overflow}px`);
  phoneDone();
  await phone.close();

  // журналът при собственика: отказите на редактора и входът през екрана са записани
  const own = await ctxFor(browser, "owner", 1440);
  const j = await own.newPage();
  await j.goto(`${base}/admin/nastroyki/zhurnal`, { waitUntil: "networkidle" });
  const log = await j.locator(".ad-audit").innerText();
  check("журнал: отказите и входът са записани", log.includes("Отказан достъп") && log.includes("Вход"));
  const entities = await j.locator("#a-entity option").allInnerTexts();
  check("журнал: във филтъра няма старите „Бележка“ и „Задача“", entities.includes("Запитване") && !entities.includes("Бележка") && !entities.includes("Задача"), entities.join(", "));
  await own.close();
}

async function main() {
  const { chromium } = await import("playwright");
  seed();
  const browser = await chromium.launch();
  try {
    await screenshots(browser);
    await menusAndDenials(browser);
    await failedCounter(browser);
    await keyboardAndPhone(browser);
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
