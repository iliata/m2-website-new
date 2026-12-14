// Навигация без презареждане (през менюто) до всеки основен раздел, до категория в него и до продукт.
// Причината: на пробния сайт „Врати“ даваше „This page couldn't load“ при отваряне от менюто, а при директно
// зареждане работеше, защото готовата страница се сервира като файл, а данните за навигацията ги смята Worker-ът.
// Върви местно със `npm run test:e2e:smoke` и срещу пробния сайт с `npm run test:e2e:nav-staging`.
import { expect, test } from "playwright/test";

const sections = [
  ["Подове", "/podove"], ["Стени", "/steni"], ["Врати", "/vrati"], ["Баня", "/banya"], ["Навън", "/navan"],
];
const errorPage = /This page couldn.t load|Application error|A server error occurred|Internal Server Error/i;

async function throughMenu(page, name, href, sub) {
  if (page.viewportSize().width < 1000) {
    await page.locator("header .hx-burger").click();
    await page.locator("dialog.hx-mobile button", { hasText: name }).first().click();
    // Баня: подкатегориите са в групи, които се отварят (решение № 128)
    const group = page.locator(`dialog.hx-mobile :has(> button[aria-expanded="true"]) details.hx-mobile-group:has(a[href^="${href}/"]) summary`).first();
    if (sub && await group.count()) await group.click();
    await (sub ? page.locator(`dialog.hx-mobile :has(> button[aria-expanded="true"]) a[href^="${href}/"]`).first() : page.locator(`dialog.hx-mobile a.hx-mobile-all[href="${href}"]`)).click();
  } else {
    await page.locator("header button.hx-link", { hasText: name }).first().hover();
    await (sub ? page.locator(`#hx-panel a[href^="${href}/"]`).first() : page.locator(`#hx-panel a.hx-panel-all[href="${href}"]`)).click();
  }
}

const staging = !!process.env.SMOKE_BASE_URL;
const note = (text) => { test.info().annotations.push({ type: "бележка", description: text }); console.log(`  ${text}`); };

/**
 * Страницата е сменена без презареждане, има заглавие и не е страницата за грешка.
 *
 * Местно това е строго. На пробния сайт в безплатния план на Workers заявката за данните на прехода понякога минава
 * тавана на процесорното време (отговор 503, „Worker exceeded CPU time limit“): браузърът тогава или зарежда готовата
 * страница наново, или показва страницата за грешка. Това е ограничение на плана, не грешка в сайта, затова там се
 * отбелязва и проверката продължава от готовата страница. Страница за грешка при отговор 200 (грешка в самия сайт,
 * каквато беше „Too many subrequests“ при „Врати“) проваля проверката и на пробния сайт.
 */
async function expectPage(page, pathPrefix, state) {
  await expect.poll(() => new URL(page.url()).pathname, { timeout: 20000 }).toMatch(new RegExp(`^${pathPrefix}`));
  await page.waitForLoadState("domcontentloaded");
  const pathname = new URL(page.url()).pathname;
  let text = await page.locator("body").innerText();
  if (errorPage.test(text) && staging && state.refused.some((url) => new URL(url).pathname === pathname)) {
    note(`таван на процесорното време (503) → страница за грешка: ${pathname}`);
    state.errors.length = 0;
    await page.reload({ waitUntil: "load" });
    text = await page.locator("body").innerText();
  }
  expect(text, pathname).not.toMatch(errorPage);
  await expect(page.locator("main h1").first()).toBeVisible({ timeout: 20000 });
  expect(state.errors, "грешки в страницата").toEqual([]);
  const soft = await page.evaluate(() => window.__navMarker === true);
  if (!soft) {
    if (!staging) expect(soft, "страницата не трябва да се презарежда").toBe(true);
    note(`презареждане вместо преход: ${pathname}`);
    await page.waitForTimeout(1500);
    await page.evaluate(() => { window.__navMarker = true; });
  }
}

for (const [name, href] of sections) {
  test(`менюто отваря „${name}“, категория и продукт без страница за грешка`, async ({ page }) => {
    test.setTimeout(120000);
    const errors = { errors: [], refused: [] };
    page.on("pageerror", (e) => errors.errors.push(String(e.message).slice(0, 200)));
    // отказани заявки за данните на прехода (таванът на процесорното време дава 503)
    page.on("response", (r) => { if (r.status() >= 500 && r.url().includes("_rsc")) errors.refused.push(r.url()); });
    await page.goto("/", { waitUntil: "load" });
    // менюто работи след оживяването на страницата
    await expect(page.locator("header .hx-burger, header button.hx-link").first()).toBeAttached();
    await page.waitForTimeout(1500);
    await page.evaluate(() => { window.__navMarker = true; });

    await throughMenu(page, name, href, false);
    await expectPage(page, `${href}$`, errors);

    await throughMenu(page, name, href, true);
    await expectPage(page, `${href}/[^/]+`, errors);

    const product = page.locator(`main a[href^="${href}/"]`).filter({ has: page.locator("img, svg") }).first();
    if (await product.count()) {
      const target = await product.getAttribute("href");
      if (target.split("/").length >= 4) {
        await product.click();
        await expectPage(page, target.split("?")[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), errors);
        await page.goBack();
        await expectPage(page, `${href}/[^/]+`, errors);
      }
    }
  });
}
