/**
 * Проверка на „Каталог → Преглед на Баня“ в панела (решение № 134), на 1440 и 390 px: собственикът вижда опашката,
 * приема едно предложение, избира категория за продукт без предложение и оставя един на мястото му; всеки от тях
 * излиза от опашката и решението е в журнала. Редакторът и продажбите нямат достъп.
 *
 * Сайтът трябва да върви при разработка: BASE_URL=http://localhost:3270 npx tsx scripts/check-bath-review.ts
 * Променя само местните примерни данни на панела (.admin-local); `npm run admin:seed` ги връща.
 */
import "./env-d";
import fs from "node:fs";
import path from "node:path";
import type { Browser, Page } from "playwright";

const base = process.env.BASE_URL ?? "http://localhost:3270";
const shots = path.join("screenshots", "cx");
const PAGE = "/admin/katalog/banya-pregled";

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
  const el = page.locator("[data-bath-review-counts]");
  return { unplaced: Number(await el.getAttribute("data-unplaced")), mismatch: Number(await el.getAttribute("data-mismatch")) };
};

async function main() {
  fs.mkdirSync(shots, { recursive: true });
  const { chromium } = await import("playwright");
  const browser = await chromium.launch();

  for (const role of ["editor", "sales"] as const) {
    const ctx = await as(browser, role);
    const page = await ctx.newPage();
    await page.goto(base + PAGE);
    check(`${role}: няма достъп до прегледа`, (await page.locator("[data-bath-review-counts]").count()) === 0);
    check(`${role}: прегледът не е в менюто`, (await page.locator(`a[href="${PAGE}"]`).count()) === 0);
    await ctx.close();
  }

  for (const width of [1440, 390]) {
    const ctx = await as(browser, "owner", width);
    const page = await ctx.newPage();
    await page.goto(base + PAGE);
    const start = await counts(page);
    check(`${width}: опашката се вижда с бройките`, start.unplaced + start.mismatch > 0, JSON.stringify(start));
    check(`${width}: прегледът е в менюто на собственика`, (await page.locator(`a[href="${PAGE}"]`).count()) > 0);
    check(`${width}: без хоризонтален скрол`, await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    await page.screenshot({ path: path.join(shots, `banya-pregled-${width}.png`) });

    // приема предложение
    const withSuggestion = page.locator('[data-bath-item]:has([data-bath-suggestion]:not([data-bath-suggestion=""]))').first();
    const slug = await withSuggestion.getAttribute("data-bath-item");
    await withSuggestion.locator('button[value="accept"]').click();
    await page.waitForFunction((s) => !document.querySelector(`[data-bath-item="${s}"]`), slug);
    const afterAccept = await counts(page);
    check(`${width}: приетото предложение излиза от опашката`, afterAccept.unplaced + afterAccept.mismatch === start.unplaced + start.mismatch - 1, JSON.stringify(afterAccept));

    // без избрана категория: грешка до полето, нищо не се записва
    const bare = page.locator('[data-bath-item]:has([data-bath-suggestion=""])').first();
    if (await bare.count()) {
      const bareSlug = await bare.getAttribute("data-bath-item");
      await bare.locator('button[value="choose"]').click();
      await bare.locator('[role="alert"]').first().waitFor();
      check(`${width}: без избрана категория има грешка и продуктът остава`, (await page.locator(`[data-bath-item="${bareSlug}"]`).count()) === 1);
      await bare.locator("select").selectOption({ index: 1 });
      await bare.locator('button[value="choose"]').click();
      await page.waitForFunction((s) => !document.querySelector(`[data-bath-item="${s}"]`), bareSlug);
      check(`${width}: избраната категория се записва`, true);
    }

    // „остава където е“
    const keep = page.locator("[data-bath-item]").first();
    const keepSlug = await keep.getAttribute("data-bath-item");
    await keep.locator('button[value="keep"]').click();
    await page.waitForFunction((s) => !document.querySelector(`[data-bath-item="${s}"]`), keepSlug);
    check(`${width}: „остава където е“ маха продукта от опашката`, true);

    await page.goto(`${base}/admin/katalog/serii/${slug}`);
    check(`${width}: страницата на продукта в панела се отваря`, (await page.locator("h1").count()) > 0);
    await page.goto(`${base}/admin/nastroyki/zhurnal`);
    const journal = await page.locator("body").innerText();
    check(`${width}: решението е в журнала`, /series_site|Сери|серия/i.test(journal));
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
