/**
 * Проверка на панела в локален режим (сайтът трябва да върви: `npm run dev`).
 * Употреба: npm run check:admin   (BASE_URL по подразбиране http://localhost:3000)
 *
 * 1. Зарежда наново примерните данни (`npm run admin:seed`).
 * 2. Скрийншоти по роля: табло, списък, запитване за стая; 1440 и 390 → screenshots/admin/.
 * 3. Менюто по роля; отказ за редактора (страница, износ); износът само за собственика и без формули.
 * 4. Брояч, който не се зарежда: „Не успяхме да заредим“ и „Опитай отново“, не нула.
 * 5. Две едновременни „Поеми“ от двама служители: едното успява, другото казва кой е поел.
 * 6. Целият път на запитване за стая: поемане, бележка, дата за следващ контакт, приключване.
 *    На 1440 само с клавиатурата, на 390 с докосване и менюто на телефон.
 * Накрая данните се зареждат наново, за да остане чисто.
 */
import "./env-d";
import { spawnSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Browser, BrowserContext, Page } from "playwright";

const base = process.env.BASE_URL ?? "http://localhost:3000";
const shots = path.join("screenshots", "admin");
const storeDir = path.dirname(process.env.ADMIN_LOCAL_STORE || path.join(".admin-local", "store.json"));
const users = { owner: "u-owner", sales: "u-sales", editor: "u-editor" } as const;
type Role = keyof typeof users;

const results: [string, boolean, string?][] = [];
const check = (name: string, ok: boolean, info?: string) => {
  results.push([name, ok, info]);
  console.log(`${ok ? "OK  " : "FAIL"}  ${name}${info ? `  (${info})` : ""}`);
};

function seed() {
  const r = spawnSync(process.execPath, ["--import", "tsx", "--conditions=react-server", "scripts/admin-seed.ts"], { stdio: "pipe", encoding: "utf8" });
  if (r.status !== 0) throw new Error(`admin:seed: ${r.stderr}`);
}

const dayPlus = (n: number) => {
  const d = new Date(Date.now() + n * 86_400_000);
  return d.toLocaleDateString("en-CA", { timeZone: "Europe/Sofia" });
};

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
        ["zapitvania", "/admin/zapitvania"],
        ["staya", "/admin/zapitvania/Z-2026-000110"],
      ]) {
        await page.goto(`${base}${url}`, { waitUntil: "networkidle" });
        await page.waitForTimeout(300);
        await page.screenshot({ path: path.join(shots, `${role}-${name}-${width}.png`), fullPage: true });
      }
      const overflow = (await page.evaluate("document.documentElement.scrollWidth - innerWidth")) as number;
      check(`${role} ${width}: без хоризонтален скрол`, overflow <= 0, `${overflow}px`);
      done();
      await ctx.close();
    }
  }
}

async function menusAndDenials(browser: Browser) {
  const expect: Record<Role, { has: string[]; not: string[] }> = {
    owner: { has: ["Начало", "Запитвания", "Серии и варианти", "Журнал", "Екип"], not: [] },
    sales: { has: ["Начало", "Запитвания"], not: ["Журнал", "Екип", "Адреси и пренасочвания"] },
    editor: { has: ["Начало", "Серии и варианти", "Адреси и пренасочвания"], not: ["Запитвания", "Журнал"] },
  };
  for (const role of ["owner", "sales", "editor"] as Role[]) {
    const ctx = await ctxFor(browser, role, 1440);
    const page = await ctx.newPage();
    await page.goto(`${base}/admin`, { waitUntil: "networkidle" });
    const links = (await page.locator(".ad-nav a").allInnerTexts()).map((s) => s.replace(/\s*\(Предстои\)/, "").trim());
    const ok = expect[role].has.every((x) => links.includes(x)) && expect[role].not.every((x) => !links.includes(x));
    check(`меню на ${role}: ${links.length} връзки, точно позволените`, ok, ok ? undefined : links.join(", "));

    const csv = await page.request.get(`${base}/api/admin/zapitvania/csv`);
    if (role === "owner") {
      const body = await csv.text();
      check("износ CSV: собственикът получава таблицата", csv.status() === 200 && body.includes("Z-2026-"), `${csv.status()}`);
      check("износ CSV: телефонът „+359…“ не става формула", body.includes(`"'+359 000 000`));
    } else check(`износ CSV: ${role} е отказан (403)`, csv.status() === 403, `${csv.status()}`);

    if (role === "editor") {
      for (const url of ["/admin/zapitvania", "/admin/zapitvania/Z-2026-000110", "/admin/nastroyki/zhurnal"]) {
        const res = await page.goto(`${base}${url}`, { waitUntil: "networkidle" });
        const html = await page.content();
        check(`редактор, пряк адрес ${url}: отказ, без данни`, !!res && html.includes("Нямате достъп") && !html.includes("+359 000 000") && !html.includes("Z-2026-000110</h1>"));
      }
    }
    await ctx.close();
  }
  // без вход: към входа; API: 401
  const anon = await browser.newContext();
  const p = await anon.newPage();
  await p.goto(`${base}/admin/zapitvania`, { waitUntil: "networkidle" });
  check("без вход: панелът води към входа", p.url().endsWith("/admin/vhod"));
  check("без вход: износът дава 401", (await p.request.get(`${base}/api/admin/zapitvania/csv`)).status() === 401);
  // входът през екрана
  await p.getByRole("button", { name: /Мария Пробна/ }).click();
  await p.waitForURL(`${base}/admin`);
  check("вход през екрана: продажбите стигат до таблото", (await p.locator("h1").innerText()).includes("Начало"));
  await anon.close();
}

async function failedCounter(browser: Browser) {
  const flag = path.join(storeDir, "fail-tasks");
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
    check("„Опитай отново“ зарежда числото", (await page.locator(".ad-stat").count()) >= 3);
  } finally {
    rmSync(flag, { force: true });
    await ctx.close();
  }
}

async function claimRace(browser: Browser) {
  const url = `${base}/admin/zapitvania/Z-2026-000106`;
  const a = await ctxFor(browser, "owner", 1440);
  const b = await ctxFor(browser, "sales", 1440);
  const pa = await a.newPage();
  const pb = await b.newPage();
  await Promise.all([pa.goto(url, { waitUntil: "networkidle" }), pb.goto(url, { waitUntil: "networkidle" })]);
  const btn = (p: Page) => p.getByRole("button", { name: "Поеми запитването" });
  await Promise.all([btn(pa).click(), btn(pb).click()]);
  await Promise.all([pa.waitForTimeout(2500), pb.waitForTimeout(0)]);
  const texts = await Promise.all([pa, pb].map((p) => p.locator(".ad-col-work").innerText()));
  const taken = texts.filter((t) => /Вече е поето от (Елена Примерна|Мария Пробна)/.test(t));
  check("две едновременни „Поеми“: едното успява, другото вижда кой е поел", taken.length === 1, texts.map((t) => t.split("\n").find((l) => l.startsWith("Вече")) ?? "поето").join(" / "));
  await a.close();
  await b.close();
}

async function keyboardFlow(browser: Browser) {
  const n = "Z-2026-000101";
  const ctx = await ctxFor(browser, "sales", 1440);
  const page = await ctx.newPage();
  const done = watchErrors(page, "път на стая, 1440, клавиатура");
  await page.goto(`${base}/admin/zapitvania`, { waitUntil: "networkidle" });

  // от списъка до запитването с Tab и Enter
  check("1440 клавиатура: стига до запитването в списъка", await tabTo(page, `el.textContent?.trim() === "${n}"`));
  await page.keyboard.press("Enter");
  await page.waitForURL(`**/admin/zapitvania/${n}`);

  check("1440 клавиатура: стига до „Поеми запитването“", await tabTo(page, `el.textContent?.trim() === "Поеми запитването"`));
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.querySelector(".ad-col-work .ad-dl")?.textContent?.includes("Мария Пробна") && document.querySelector(".ad-inquiry-head")?.textContent?.includes("В работа"));
  check("1440 клавиатура: поето от Мария Пробна, статус „В работа“", (await page.locator(".ad-col-work").innerText()).includes("В работа"));

  check("1440 клавиатура: стига до полето за бележка", await tabTo(page, `el.tagName === "TEXTAREA"`));
  await page.keyboard.type("Обадих се, иска мостри на пода.");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.querySelector(".ad-notes")?.textContent?.includes("иска мостри"));
  check("1440 клавиатура: бележката е записана", true);

  await page.goto(page.url(), { waitUntil: "networkidle" });
  const day = dayPlus(2);
  check("1440 клавиатура: стига до датата за следващ контакт", await tabTo(page, `el.getAttribute("type") === "date" && el.closest("form")?.textContent?.includes("Запиши датата")`));
  const [y, m, d] = day.split("-");
  await page.keyboard.type(`${m}${d}${y}`);
  check("1440 клавиатура: стига до „Запиши датата“", await tabTo(page, `el.textContent?.trim() === "Запиши датата"`, 5));
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => !document.querySelector(".ad-col-work dl")?.textContent?.includes("Няма дата"));
  check("1440 клавиатура: датата е записана", !(await page.locator(".ad-col-work dl").innerText()).includes("Няма дата"));

  await page.goto(page.url(), { waitUntil: "networkidle" });
  check("1440 клавиатура: стига до „Нов статус“", await tabTo(page, `el.tagName === "SELECT" && el.name === "to"`));
  // „В работа“ → възможни: Изберете, Чака обратна връзка, Приключено, Отпаднало: две стрелки надолу
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  const picked = (await page.evaluate(`document.querySelector('select[name="to"]').value`)) as string;
  check("1440 клавиатура: статусът се избира със стрелките", picked === "closed", picked);
  if (picked !== "closed") await page.locator('select[name="to"]').selectOption("closed");
  check("1440 клавиатура: стига до резултата", await tabTo(page, `el.getAttribute("type") === "radio"`, 5));
  await page.keyboard.press("Space");
  // правилото на сървъра: „Приключено“ без резултат се отказва — тук резултатът е избран
  check("1440 клавиатура: стига до „Запиши статуса“", await tabTo(page, `el.textContent?.trim() === "Запиши статуса"`, 8));
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.querySelector(".ad-inquiry-head")?.textContent?.includes("Приключено"));
  const history = await page.locator(".ad-history").innerText();
  check("1440 клавиатура: приключено; историята има поемане, бележка, дата и статус", /пое запитването/.test(history) && /добави бележка/.test(history) && /насрочи следващ контакт/.test(history) && /Приключено/.test(history));
  done();
  await ctx.close();
}

async function phoneFlow(browser: Browser) {
  const n = "Z-2026-000136";
  const ctx = await ctxFor(browser, "sales", 390);
  const page = await ctx.newPage();
  const done = watchErrors(page, "път на стая, 390");
  await page.goto(`${base}/admin`, { waitUntil: "networkidle" });

  const menu = page.getByRole("button", { name: "Меню" });
  await menu.tap();
  await page.waitForTimeout(400);
  check("390: менюто се отваря с бутона", await page.locator(".ad-side").isVisible());
  await page.keyboard.press("Escape");
  await page.waitForTimeout(400);
  check("390: Escape затваря менюто", !(await page.locator("#ad-side .ad-nav").isVisible()));
  await menu.tap();
  await page.locator(".ad-nav").getByRole("link", { name: "Запитвания", exact: true }).tap();
  await page.waitForURL("**/admin/zapitvania");
  check("390: от менюто до списъка", (await page.locator("h1").innerText()).includes("Запитвания"));

  await page.goto(`${base}/admin/zapitvania/${n}`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Поеми запитването" }).tap();
  await page.waitForFunction(() => document.querySelector(".ad-col-work .ad-dl")?.textContent?.includes("Мария Пробна") && document.querySelector(".ad-inquiry-head")?.textContent?.includes("В работа"));
  check("390: поето", true);

  await page.getByLabel("Нова бележка").fill("Пратих каталога по имейл.");
  await page.getByRole("button", { name: "Запиши бележката" }).tap();
  await page.waitForFunction(() => document.querySelector(".ad-notes")?.textContent?.includes("Пратих каталога"));
  check("390: бележката е записана", true);

  // статус „Чака обратна връзка“ без дата → грешката до полето, от сървъра
  await page.locator('select[name="to"]').selectOption({ label: "Чака обратна връзка" });
  await page.getByRole("button", { name: "Запиши статуса" }).tap();
  await page.waitForSelector(".ad-col-work .ad-field-error");
  check("390: „Чака“ без дата → грешка до полето", (await page.locator(".ad-col-work .ad-field-error").first().innerText()).includes("дата"));
  await page.getByLabel("Дата за обратна връзка").fill(dayPlus(1));
  await page.getByRole("button", { name: "Запиши статуса" }).tap();
  await page.waitForFunction(() => document.querySelector(".ad-inquiry-head")?.textContent?.includes("Чака обратна връзка"));
  check("390: „Чака обратна връзка“ с дата: записано, със задача", true);

  await page.locator('select[name="to"]').selectOption({ label: "Приключено" });
  await page.getByRole("button", { name: "Запиши статуса" }).tap();
  await page.waitForSelector(".ad-col-work .ad-field-error");
  check("390: „Приключено“ без резултат → грешка до полето", (await page.locator(".ad-col-work .ad-field-error").first().innerText()).includes("резултат"));
  await page.getByLabel("Продажба").check();
  await page.getByRole("button", { name: "Запиши статуса" }).tap();
  await page.waitForFunction(() => document.querySelector(".ad-inquiry-head")?.textContent?.includes("Приключено"));
  check("390: приключено", true);
  const overflow = (await page.evaluate("document.documentElement.scrollWidth - innerWidth")) as number;
  check("390: без хоризонтален скрол в запитването", overflow <= 0, `${overflow}px`);
  done();
  await ctx.close();

  // журналът при собственика: промените с „преди“ и „след“
  const own = await ctxFor(browser, "owner", 1440);
  const p = await own.newPage();
  await p.goto(`${base}/admin/nastroyki/zhurnal`, { waitUntil: "networkidle" });
  const log = await p.locator(".ad-audit").innerText();
  check("журнал: промените на Мария с „преди → след“", log.includes("Мария Пробна") && log.includes("Чака обратна връзка") && log.includes("→"));
  check("журнал: отказите и износът са записани", log.includes("Отказан достъп") && log.includes("Износ"));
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
    await claimRace(browser);
    await keyboardFlow(browser);
    await phoneFlow(browser);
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
