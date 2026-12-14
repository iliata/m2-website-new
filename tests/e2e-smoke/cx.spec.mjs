// Филтрите и търсенето в браузъра (DECISIONS.md № 131–132) и пътищата от обхода (docs/research/cx-audit-2026-12.md).
// Върви с бързата проверка местно и срещу пробния сайт (staging.config.mjs).
import { expect, test } from "playwright/test";

const total = async (page) => Number((await page.locator("[data-total]").first().innerText()).replace(/[^\d]/g, ""));
const ready = async (page) => {
  await expect(page.locator("[data-total]").first()).toBeVisible();
  await expect(page.locator("#cb-wait")).toHaveCount(0);
};
const mobile = (page) => (page.viewportSize()?.width ?? 1440) < 1024;

/** Избира стойност от група: на телефон през панела и „Покажи N продукта“, на компютър направо в страничната лента */
async function choose(page, facet, value) {
  const phone = mobile(page);
  if (phone && !(await page.locator("dialog[open]").count())) await page.locator(".cb-open").click();
  const scope = phone ? page.locator("dialog[open]") : page.locator(".cb-side");
  const group = scope.locator(`.cb-group[data-facet="${facet}"]`);
  await expect(group).toHaveCount(1);
  await group.evaluate((node) => { if (node instanceof HTMLDetailsElement) node.open = true; });
  // value: кодът на стойността, израз за надписа ѝ, или null за първата възможна
  const box = typeof value === "string" ? group.locator(`input[data-value="${value}"]`) : value ? group.locator("label.cb-option", { hasText: value }).locator("input") : group.locator("input[type=checkbox]:enabled");
  await box.first().check();
  if (phone) {
    const apply = scope.locator("[data-apply]");
    await expect(apply).toContainText(/\d/);
    await apply.click();
    await expect(page.locator("dialog[open]")).toHaveCount(0);
  }
}

test.describe("филтрите в списъците", () => {
  test("ИЛИ в група, И между групите; адресът носи избора; без заявки към сървъра", async ({ page }) => {
    await page.goto("/podove");
    await ready(page);
    const all = await total(page);
    const requests = [];
    page.on("request", (request) => requests.push(request.url()));

    await choose(page, "ton", "light");
    await expect(page).toHaveURL(/ton=light/);
    await expect.poll(() => total(page)).toBeLessThan(all);
    const light = await total(page);

    await choose(page, "ton", "natural");
    await expect(page).toHaveURL(/ton=light(,|%2C)natural/);
    await expect.poll(() => total(page)).toBeGreaterThan(light);
    const either = await total(page);

    await choose(page, "za", "kuhnya-banya");
    await expect(page).toHaveURL(/za=kuhnya-banya/);
    await expect.poll(() => total(page)).toBeLessThan(either);
    const narrowed = await total(page);
    expect(narrowed).toBeGreaterThan(0);

    // избраното стои като етикети над списъка, с „Изчисти всички“
    await expect(page.locator(".cb-chips [data-chip]")).toHaveCount(3);
    await expect(page.locator(".cb-chips-clear")).toBeVisible();
    // до всяка стойност има брой
    if (!mobile(page)) await expect(page.locator('.cb-side .cb-group[data-facet="marka"] .cb-option').first()).toContainText(/\d/);

    // филтрирането не пита сървъра: само статичните файлове на индекса и снимки
    const pagePath = new URL(page.url()).pathname;
    const dynamic = requests.filter((url) => url.includes("_rsc=") || (new URL(url).pathname === pagePath && !url.includes("/idx/")));
    expect(dynamic, dynamic.join("\n")).toEqual([]);
    expect(requests.some((url) => url.includes("/idx/"))).toBe(true);

    // същият адрес, зареден наново, дава същия списък
    await page.reload();
    await ready(page);
    await expect.poll(() => total(page)).toBe(narrowed);

    // „Назад“ от продукт връща същия избор
    const filtered = page.url();
    await page.locator(".material-entry a[href]").first().click();
    await page.waitForURL((url) => !url.search.includes("ton="));
    await page.goBack();
    await expect(page).toHaveURL(filtered);
    await ready(page);
    await expect.poll(() => total(page)).toBe(narrowed);

    // „Назад“ маха последния филтър, не излиза от списъка
    await page.goBack();
    await expect(page).toHaveURL(/ton=light(,|%2C)natural$/);
    await expect.poll(() => total(page)).toBe(either);

    await page.locator(".cb-chips-clear").click();
    await expect(page).not.toHaveURL(/ton=/);
    await expect.poll(() => total(page)).toBe(all);
  });

  test("0 резултата не е задънена улица: казва кой филтър да се махне", async ({ page }) => {
    await page.goto("/podove?ton=light&do=1");
    await expect(page.locator("[data-empty]")).toBeVisible();
    const recover = page.locator("[data-recover]");
    await expect(recover.first()).toBeVisible();
    await expect(recover.first()).toContainText(/\d/);
    await recover.first().click();
    await expect(page.locator("[data-empty]")).toHaveCount(0);
    await expect.poll(() => total(page)).toBeGreaterThan(0);
    await expect(page.locator(".material-entry").first()).toBeVisible();
  });

  test("подредба по цена: продуктите без цена са накрая; страниците са в адреса", async ({ page }) => {
    await page.goto("/podove/laminat?podredi=asc");
    await ready(page);
    const prices = await page.locator(".material-entry [data-price]").evaluateAll((nodes) => nodes.map((node) => Number(node.getAttribute("data-price"))));
    expect(prices.length).toBeGreaterThan(1);
    expect([...prices].sort((a, b) => a - b)).toEqual(prices);
    await page.goto("/podove?stranitsa=2");
    await ready(page);
    await expect(page.locator(".material-pagination")).toContainText("2");
    await page.locator('[data-page="next"]').click();
    await expect(page).toHaveURL(/stranitsa=3/);
  });

  test("телефон: бутонът е лепкав, панелът брои на живо, целите са поне 44 px", async ({ page }) => {
    test.skip(!mobile(page), "само на телефон");
    await page.goto("/banya/sanitaren-fayans/smesiteli");
    await ready(page);
    const all = await total(page);
    await page.locator(".cb-open").click();
    const sheet = page.locator("dialog[open]");
    await expect(sheet.locator("[data-apply]")).toContainText(String(all));
    await sheet.locator('.cb-group[data-facet="pokritie"] input[data-value="cherno"]').check();
    await expect(sheet.locator("[data-apply]")).not.toContainText(String(all));
    // адресът още не е сменен: на телефон изборът се потвърждава
    expect(page.url()).not.toContain("pokritie");
    const small = await sheet.locator("label.cb-option, button, summary, select").evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().height).filter((height) => height > 0 && height < 44));
    expect(small).toEqual([]);
    await sheet.locator("[data-apply]").click();
    await expect(page).toHaveURL(/pokritie=cherno/);
    await expect.poll(() => total(page)).toBeLessThan(all);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });

  test("сърцето за „Моят проект“ е на всяка карта в списъците и в търсенето", async ({ page }) => {
    for (const [url, card] of [["/podove/laminat", ".material-entry"], ["/obekti/ofis", ".grid-catalog > div"], [`/tarsene?q=${encodeURIComponent("ламинат")}`, ".material-entry"]]) {
      await page.goto(url);
      await expect(page.locator(card).first()).toBeVisible();
      const cards = await page.locator(card).count();
      await expect(page.locator(`${card} [data-project-add]`), url).toHaveCount(cards);
    }
  });
});

test.describe("пътищата от обхода", () => {
  test("светъл под за кухня до определена цена → „Моят проект“", async ({ page }) => {
    // в каталога днес има само два светли пода за кухня и баня и двата са без цена: таванът на цената дава 0,
    // а страницата казва кой филтър да се махне
    await page.goto("/podove?za=kuhnya-banya&ton=light&do=40&merka=area");
    await expect(page.locator('[data-recover="cena"]')).toBeVisible();
    await page.locator('[data-recover="cena"]').click();
    await expect.poll(() => total(page)).toBeGreaterThan(0);
    await page.locator(".material-entry [data-project-add]").first().click();
    await expect(page.locator("dialog[open] [data-project-picker], dialog[open]").first()).toBeVisible();
  });

  test("врата със стъкло; черен смесител; окачена тоалетна; облицовки за баня", async ({ page }) => {
    for (const [url, facet] of [
      ["/vrati/interiorni-vrati", ["staklo", null]],
      ["/banya/sanitaren-fayans/smesiteli", ["pokritie", "cherno"]],
      ["/banya/sanitaren-fayans/toaletni-chinii", ["montazh", "stenen"]],
      ["/steni", ["pomeshtenie", /баня/i]],
    ]) {
      await page.goto(url);
      await ready(page);
      const all = await total(page);
      await choose(page, facet[0], facet[1]);
      await expect.poll(() => total(page), url).toBeLessThan(all);
      expect(await total(page), url).toBeGreaterThan(0);
    }
  });

  test("работното време на шоурума е на „Контакти“", async ({ page }) => {
    await page.goto("/kontakti");
    await expect(page.locator("main")).toContainText(/Работно време/i);
  });
});

test.describe("търсенето", () => {
  const queries = ["ламинат ак4", "spc", "дъб натурал", "grohe черен", "vrata", "смесител за мивка черен", "ламинта", "laminat", "грое", "ac5", "гранитогрес 60x60", "паркет дъб"];
  test("заявките от обхода намират продукти, без сървър", async ({ page }) => {
    await page.goto("/tarsene");
    const requests = [];
    page.on("request", (request) => requests.push(request.url()));
    for (const q of queries) {
      await page.locator("[data-search-input]").fill(q);
      await page.locator("[data-search-input]").press("Enter");
      await expect(page.locator("[data-total]").first(), q).toBeVisible();
      expect(await total(page), q).toBeGreaterThan(0);
      await expect(page.locator(".material-entry").first(), q).toBeVisible();
    }
    const dynamic = requests.filter((url) => url.includes("_rsc=") || new URL(url).pathname === "/tarsene");
    expect(dynamic, dynamic.join("\n")).toEqual([]);
  });

  test("резултатите са по раздели, с филтри; грешката се поправя; няма празна задънена улица", async ({ page }) => {
    await page.goto("/tarsene?q=vrata");
    await expect(page.locator('[data-part="doors"]')).toBeVisible();
    if (!mobile(page)) await expect(page.locator('.cb-side .cb-group[data-facet="razdel"]')).toBeVisible();
    await page.locator('[data-part="doors"] .cb-part-head a').click();
    await expect(page).toHaveURL(/razdel=doors/);
    await expect(page.locator("[data-part]")).toHaveCount(0);

    await page.goto(`/tarsene?q=${encodeURIComponent("смисител")}`);
    await expect(page.locator("[data-search-notice]")).toContainText("смесител");
    expect(await total(page)).toBeGreaterThan(0);

    await page.goto(`/tarsene?q=${encodeURIComponent("хеликоптер")}`);
    const none = page.locator("[data-search-none]");
    await expect(none).toContainText("хеликоптер");
    await expect(none.locator('a[href^="tel:"]')).toBeVisible();
    await expect(none.locator('a[href="/podove"]')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  });
});
