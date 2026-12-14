// Цените на вратите Barański: страниците на моделите показват „от X € с ДДС“, конфигураторът показва цена,
// а избраната дръжка влиза в сбора с цената от картата си.
// Причината (14.12): на пробния сайт всички врати бяха „Цена при запитване“, а изборът на дръжка махаше сбора.
// Иска сборка с набора с крайните цени. С демо набора (обикновеното `npm run build`) проверката се пропуска,
// освен ако е зададено M2_EXPECT_DOOR_PRICES=1 или се пуска срещу пробния сайт: там липсата на цени е грешка.
import { expect, test } from "playwright/test";

const mustHavePrices = !!process.env.SMOKE_BASE_URL || process.env.M2_EXPECT_DOOR_PRICES === "1";
const pages = [
  ["Grand A.1", "/vrati/interiorni-vrati/vrata-grand-baranski-premium"],
  ["Sofia A.0", "/vrati/interiorni-vrati/vrata-sofia-baranski-optimo"],
  ["Lupo A.2", "/vrati/interiorni-vrati/vrata-lupo-baranski-premium?tsvyat=a-2"],
];
const cents = (text) => Number(text.replace(/[^\d,]/g, "").replace(",", "."));

async function realData(page) {
  await page.goto("/konfigurator-vrati", { waitUntil: "domcontentloaded" });
  await expect(page.locator("[data-door-collection]").first()).toBeVisible();
  return (await page.locator("[data-door-demo]").count()) === 0;
}

test("страниците на вратите Barański показват цена, не „при запитване“", async ({ page }) => {
  const real = await realData(page);
  test.skip(!real && !mustHavePrices, "сборката е с демо набора: няма цени на вратите");
  expect(real, "сайтът е с демо набора на вратите").toBe(true);
  for (const [name, url] of pages) {
    await page.goto(url, { waitUntil: "domcontentloaded" });
    const price = page.locator(".text-price").first();
    await expect(price, name).toBeVisible();
    const text = await price.innerText();
    expect(text, name).toMatch(/^от \d[\d\s]*,\d{2} €/);
    expect(cents(text), name).toBeGreaterThan(100);
    await expect(page.locator("[data-door-entry]").first(), name).toHaveAttribute("href", /\/konfigurator-vrati\?m=/);
  }
});

test("в конфигуратора дръжката влиза в сбора с цената от картата си", async ({ page }) => {
  const real = await realData(page);
  test.skip(!real && !mustHavePrices, "сборката е с демо набора");
  expect(real, "сайтът е с демо набора на вратите").toBe(true);
  // готова врата до стъпката за дръжката: Sofia A.0, 80 см, с фалц, стена 100 мм, с ключ
  await page.goto("/konfigurator-vrati?m=sofia-a0&c=o01&w=80&s=left&r=rebated&t=100&l=key", { waitUntil: "networkidle" });
  const root = page.locator("[data-door-configurator]");
  if ((await root.getAttribute("data-door-step")) !== "handle") await page.locator(".dc-step-chip", { hasText: "Дръжка" }).first().click();
  await expect(root).toHaveAttribute("data-door-step", "handle");
  const total = page.locator("[data-door-aside] [data-door-total]").first();
  const bar = page.locator("[data-door-bar-price]");
  const open = async () => {
    if ((await bar.isVisible()) && (await bar.getAttribute("aria-expanded")) === "false") await bar.click();
  };
  const close = async () => {
    if ((await bar.isVisible()) && (await bar.getAttribute("aria-expanded")) === "true") await bar.click();
  };
  await expect(page.locator('[data-door-option^="handleModel:"]').first()).toBeVisible();
  await open();
  // без дръжка изборът още не е пълен: сборът е на редовете дотук, всички с цена
  const lines = await page.locator("[data-door-aside] [data-door-line] [data-cents]").evaluateAll((els) => els.map((el) => Number(el.getAttribute("data-cents"))));
  expect(lines.length, "редове с цена преди дръжката").toBeGreaterThan(1);
  const before = lines.reduce((sum, value) => sum + value, 0);
  expect(before).toBeGreaterThan(0);
  await close();
  const cards = page.locator('[data-door-option^="handleModel:"]:has([data-door-handle-cents])');
  const count = await cards.count();
  expect(count, "карти на дръжки с цена").toBeGreaterThan(3);
  for (const index of [0, Math.floor(count / 2), count - 1]) {
    const card = cards.nth(index);
    const shown = Number(await card.locator("[data-door-handle-cents]").getAttribute("data-door-handle-cents"));
    await close();
    await card.scrollIntoViewIfNeeded();
    await card.click();
    await open();
    await expect(total, `дръжка ${index}: сборът остава с цена`).toBeAttached();
    await expect.poll(async () => Number(await total.getAttribute("data-door-total")) - before, { message: `дръжка ${index}: редът е цената от картата` }).toBe(shown);
  }
});
