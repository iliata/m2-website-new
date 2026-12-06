import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const origin = process.argv[2] ?? "http://localhost:3000";
const output = "screenshots/performance/after";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await page.goto(origin + "/podove");
  await page.evaluate(() => { window.catalogSession = 1; });
  const filters = page.getByRole("region", { name: "Филтри на каталога" });
  const entries = page.locator(".material-entry");
  const text = async () => {
    const status = filters.getByRole("status");
    await page.waitForFunction(() => document.querySelector(".material-filter-head [role=status]")?.getAttribute("aria-busy") === "false");
    return status.textContent();
  };
  const before = await text();
  assert.equal(await entries.count(), 10);
  const brand = filters.getByLabel("Марка", { exact: true });
  await brand.press("Enter");
  await filters.getByRole("group", { name: "Избор · Марка" }).waitFor();
  await page.keyboard.press("Escape");
  await filters.getByRole("group", { name: "Избор · Марка" }).waitFor({ state: "hidden" });
  await filters.getByRole("button", { name: "Светло", exact: true }).click();
  await page.waitForURL(/ton=light/);
  assert.notEqual(await text(), before);
  await filters.getByRole("button", { name: "Дървесен вид", exact: true }).click();
  await page.waitForURL(/izgled=wood/);
  await filters.getByLabel("Стая", { exact: true }).click();
  await filters.getByRole("group", { name: "Избор · Стая" }).getByRole("button", { name: "Хол", exact: true }).click();
  await page.waitForURL(/pomeshtenie=hol/);
  assert.match(await text(), /сери/);
  assert.match(page.url(), /ton=light/);
  assert.match(page.url(), /izgled=wood/);
  const firstHref = await entries.first().locator("a").first().getAttribute("href");
  await page.screenshot({ path: output + "/catalog-filtered-mobile.png", animations: "disabled" });
  await entries.first().evaluate((entry) => entry.scrollIntoView({ block: "start", behavior: "instant" }));
  await page.waitForLoadState("networkidle");
  await page.screenshot({ path: output + "/catalog-samples-mobile.png", animations: "disabled" });

  await filters.getByRole("button", { name: "Фотографии", exact: true }).click();
  await page.waitForURL(/snimki=detail/);
  assert.equal(await entries.first().locator("a").first().getAttribute("href"), firstHref);
  await filters.getByRole("button", { name: "Махнете филтъра Светло", exact: true }).click();
  await page.waitForURL((url) => !url.searchParams.has("ton"));
  assert.equal(await page.evaluate(() => window.catalogSession), 1, "Filters and photo mode must not reload the document");
  await filters.getByText("Цена, размер и още филтри", { exact: true }).click();
  await filters.getByLabel("Цена от").fill("80");
  await filters.getByLabel("Цена до").fill("70");
  await filters.getByRole("button", { name: "Приложете диапазона" }).click();
  assert.equal(await filters.getByLabel("Цена до").evaluate((input) => input.validity.customError), true);
  await filters.getByLabel("Цена от").fill("10");
  await filters.getByRole("button", { name: "Приложете диапазона" }).click();
  await page.waitForURL((url) => url.searchParams.get("ot") === "10" && url.searchParams.get("do") === "70");
  assert.match(await text(), /сери/);
  assert.ok(await filters.getByRole("button", { name: /Махнете филтъра Цена 10–70/ }).isVisible());
  await filters.getByRole("button", { name: "Изчистете всички" }).click();
  await page.waitForURL((url) => !url.search);
  const firstPage = await entries.first().locator("h2").textContent();
  await page.getByRole("link", { name: /Следваща/ }).click();
  await page.waitForURL(/stranitsa=2/);
  assert.notEqual(await entries.first().locator("h2").textContent(), firstPage);
  assert.equal(await entries.count(), 10);
  await page.close();

  const routes = ["/", "/produkti", "/podove", "/banya", "/pomoshtnik", "/vizualizator"];
  for (const width of [320, 375, 390, 768, 1024, 1440]) {
    const check = await browser.newPage({ viewport: { width, height: 900 }, isMobile: width <= 390, hasTouch: width <= 390 });
    for (const path of routes) {
      const response = await check.goto(origin + path);
      assert.equal(response.status(), 200, path);
      const excess = await check.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.ok(excess <= 1, `${path} at ${width}px has ${excess}px overflow`);
    }
    if (width <= 390 || width === 1440) {
      await check.getByRole("button", { name: "Примерна кухня" }).click();
      await check.locator(".m2-stage canvas").waitFor();
      const excess = await check.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.ok(excess <= 1, `Active studio at ${width}px has ${excess}px overflow`);
    }
    if (width === 1440) {
      await check.goto(origin + "/podove");
      await check.screenshot({ path: output + "/catalog-desktop.png", animations: "disabled" });
    }
    await check.close();
  }
  console.log("Catalog passed: combined filters, live count, removal, price range, photo switch, real pagination, and 36 viewport/route checks plus the active workbench.");
} finally {
  await browser.close();
}
