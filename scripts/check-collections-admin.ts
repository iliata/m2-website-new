/**
 * Проверка на „Каталог → Колекции“ в панела (решение № 139), на 1440 и 390 px: собственикът вижда продуктите без
 * колекция с доказателство, слага един в позната колекция и казва за друг, че няма колекция; всеки излиза от
 * опашката и решението е в журнала. Без избор има грешка до полето. Редакторът и продажбите нямат достъп.
 *
 * Сайтът трябва да върви при разработка: BASE_URL=http://localhost:3270 npx tsx scripts/check-collections-admin.ts
 * Променя само местните примерни данни на панела (.admin-local); `npm run admin:seed` ги връща.
 */
import "./env-d";
import fs from "node:fs";
import path from "node:path";
import type { Browser, Page } from "playwright";

const base = process.env.BASE_URL ?? "http://localhost:3270";
const shots = path.join("screenshots", "kolektsii");
const PAGE = "/admin/katalog/kolektsii";

const results: [string, boolean][] = [];
const check = (label: string, ok: boolean, detail = "") => {
  results.push([label, ok]);
  console.log(`${ok ? "✓" : "✗"} ${label}${!ok && detail ? ` — ${detail}` : ""}`);
};

async function as(browser: Browser, role: "owner" | "editor" | "sales", width = 1440) {
  const phone = width < 700;
  const ctx = await browser.newContext({ viewport: { width, height: phone ? 844 : 900 }, isMobile: phone, hasTouch: phone });
  await ctx.addCookies([{ name: "m2_admin_dev", value: `u-${role}`, url: base }]);
  return ctx;
}

const counts = async (page: Page) => {
  const el = page.locator("[data-collection-review-counts]");
  return { review: Number(await el.getAttribute("data-review")), decided: Number(await el.getAttribute("data-decided")) };
};
const gone = (page: Page, slug: string | null) => page.waitForFunction((s) => !document.querySelector(`[data-collection-item="${s}"]`), slug);

async function main() {
  fs.mkdirSync(shots, { recursive: true });
  const { chromium } = await import("playwright");
  const browser = await chromium.launch();

  for (const role of ["editor", "sales"] as const) {
    const ctx = await as(browser, role);
    const page = await ctx.newPage();
    await page.goto(base + PAGE);
    check(`${role}: няма достъп до колекциите`, (await page.locator("[data-collection-review-counts]").count()) === 0);
    check(`${role}: екранът не е в менюто`, (await page.locator(`a[href="${PAGE}"]`).count()) === 0);
    await ctx.close();
  }

  for (const width of [1440, 390]) {
    const ctx = await as(browser, "owner", width);
    const page = await ctx.newPage();
    await page.goto(base + PAGE);
    // формите работят след зареждането на скриптовете
    await page.waitForLoadState("networkidle");
    const start = await counts(page);
    check(`${width}: опашката се вижда с бройките`, start.review > 0, JSON.stringify(start));
    check(`${width}: екранът е в менюто на собственика`, (await page.locator(`a[href="${PAGE}"]`).count()) > 0);
    check(`${width}: без хоризонтален скрол`, await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    await page.screenshot({ path: path.join(shots, `panel-kolektsii-${width}.png`) });

    // без избрана колекция: грешка до полето, продуктът остава
    const first = page.locator("[data-collection-item]").first();
    const slug = await first.getAttribute("data-collection-item");
    await first.locator('button[value="assign"]').click();
    await first.locator('[role="alert"]').first().waitFor();
    check(`${width}: без избрана колекция има грешка и продуктът остава`, (await page.locator(`[data-collection-item="${slug}"]`).count()) === 1);

    // избрана колекция
    await first.locator("select").selectOption({ index: 1 });
    await first.locator('button[value="assign"]').click();
    await gone(page, slug);
    const afterAssign = await counts(page);
    check(`${width}: продуктът с избрана колекция излиза от опашката`, afterAssign.review === start.review - 1 && afterAssign.decided === start.decided + 1, JSON.stringify(afterAssign));

    // „няма колекция“
    const next = page.locator("[data-collection-item]").first();
    const nextSlug = await next.getAttribute("data-collection-item");
    await next.locator('button[value="none"]').click();
    await gone(page, nextSlug);
    const afterNone = await counts(page);
    check(`${width}: „няма колекция“ маха продукта от опашката`, afterNone.review === start.review - 2, JSON.stringify(afterNone));

    await page.goto(`${base}/admin/nastroyki/zhurnal`);
    check(`${width}: решението е в журнала`, /series_site|Сери|серия/i.test(await page.locator("body").innerText()));
    await ctx.close();
  }

  await browser.close();
  const failed = results.filter(([, ok]) => !ok);
  console.log(`\n${results.length - failed.length} от ${results.length} проверки минаха`);
  if (failed.length) process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
