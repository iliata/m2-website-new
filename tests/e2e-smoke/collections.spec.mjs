// Колекциите в каталога (DECISIONS.md № 139): изгледът „По колекции“, страницата на колекция, връзката от продукта,
// колекциите в търсенето и входът към конфигуратора на врати. Върви с бързата проверка местно и срещу пробния сайт.
import { expect, test } from "playwright/test";

const FAUCETS = "/banya/sanitaren-fayans/smesiteli";
const ready = async (page) => {
  await expect(page.locator("[data-total]").first()).toBeVisible();
  await expect(page.locator("#cb-wait")).toHaveCount(0);
};
const noOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const mobile = (page) => (page.viewportSize()?.width ?? 1440) < 1024;
const doorsOpen = !!process.env.SMOKE_BASE_URL || process.env.M2_EXPECT_DOOR_PRICES === "1";

test.describe("колекциите", () => {
  test("подове → колекция → декор → „Моят проект“", async ({ page }) => {
    await page.goto("/podove?pokazi=kolektsii");
    await ready(page);
    await expect(page.locator("[data-show]")).toHaveAttribute("data-show", "kolektsii");
    const card = page.locator("[data-collection]").first();
    await expect(card.locator("[data-models]")).toContainText(/\d+ (декора|модела)/);
    expect(await noOverflow(page)).toBe(true);
    await card.locator("h2 a").click();
    // серията е колекцията: декорите ѝ са на нейната страница
    await expect(page).toHaveURL(/\/podove\/[^/]+\/[^/?]+/);
    await expect(page.locator("h1")).toBeVisible();
    await page.locator("main [data-project-add]").first().click();
    await expect(page.locator("dialog[open]").first()).toBeVisible();
  });

  test("смесители → колекция → продукт и обратно към колекцията", async ({ page }) => {
    await page.goto(FAUCETS);
    await ready(page);
    // тук колекциите са подразбиращият се изглед
    await expect(page.locator("[data-show]")).toHaveAttribute("data-show", "kolektsii");
    await expect(page.locator("[data-collections]")).toBeVisible();
    const card = page.locator("[data-collection]").first();
    const name = (await card.locator("h2").innerText()).trim();
    await card.locator("h2 a").click();
    await expect(page).toHaveURL(/\/smesiteli\/kolektsiya\//);
    await expect(page.locator("[data-collection-head] h1")).toHaveText(name);
    await ready(page);
    expect(await noOverflow(page)).toBe(true);
    await page.locator(".material-entry h2 a").first().click();
    await expect(page.locator("[data-collection-link]")).toContainText(name);
    await expect(page.locator("[data-collection-more]")).toBeVisible();
    await page.locator("[data-collection-link]").click();
    await expect(page.locator("[data-collection-head] h1")).toHaveText(name);
  });

  test("филтърът важи и по колекции: колекцията казва колко от моделите ѝ минават", async ({ page }) => {
    await page.goto(`${FAUCETS}?pokritie=cherno`);
    await ready(page);
    await expect(page.locator("[data-show]")).toHaveAttribute("data-show", "kolektsii");
    // изборът от адреса се прилага в браузъра, след като дойде индексът
    await expect(page.locator('[data-collection] [data-models]:has-text(" от ")').first()).toBeVisible();
    const partial = await page.locator("[data-collection] [data-models]").evaluateAll((nodes) => nodes.filter((node) => Number(node.dataset.models) < Number(node.dataset.modelsTotal)).length);
    expect(partial).toBeGreaterThan(0);
  });

  test("изборът на изглед и филтрите остават при „Назад“", async ({ page }) => {
    await page.goto(FAUCETS);
    await ready(page);
    await page.locator("[data-show-products]").click();
    await expect(page).toHaveURL(/pokazi=produkti/);
    await expect(page.locator("[data-collection]")).toHaveCount(0);
    await page.goto(`${FAUCETS}?pokazi=produkti&pokritie=cherno`);
    await ready(page);
    await page.locator(".material-entry h2 a").first().click();
    await expect(page.locator("h1")).toBeVisible();
    await expect(page).not.toHaveURL(/pokazi=/);
    await page.goBack();
    await expect(page).toHaveURL(/pokazi=produkti/);
    await expect(page).toHaveURL(/pokritie=cherno/);
    await ready(page);
    await expect(page.locator("[data-show]")).toHaveAttribute("data-show", "produkti");
  });

  test("търсенето показва колекциите първи, на латиница и на кирилица", async ({ page }) => {
    for (const query of ["trend", "тренд", "grohe essence"]) {
      await page.goto(`/tarsene?q=${encodeURIComponent(query)}`);
      await expect(page.locator("[data-search-collections] a").first(), query).toBeVisible();
    }
    await expect(page.locator("[data-search-collections]")).toContainText("Grohe Essence");
    expect(await noOverflow(page)).toBe(true);
  });

  test("врати → колекция → модел → конфигуратор", async ({ page }) => {
    await page.goto("/vrati/interiorni-vrati?pokazi=kolektsii");
    await ready(page);
    const card = page.locator('[data-collection]:has-text("Trend")').first();
    await expect(card.locator("[data-models]")).toContainText(/модела/);
    await card.locator("h2 a").click();
    await expect(page.locator("h1")).toContainText("Trend");
    test.skip(!doorsOpen, "конфигураторът е затворен без набора с данни (решение № 119)");
    await expect(page.locator("[data-door-collection-entry]")).toHaveAttribute("href", /kol=trend/);
    await expect(page.locator("[data-door-entry]")).toHaveAttribute("href", /m=trend-/);
    await page.locator("[data-door-collection-entry]").click();
    // конфигураторът взима колекцията от връзката и после държи избора в своя адрес
    await expect(page).toHaveURL(/konfigurator-vrati/);
    await expect(page.locator("main")).toContainText("Trend");
    expect(mobile(page) ? await noOverflow(page) : true).toBe(true);
  });
});
