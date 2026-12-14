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
    // подредбата от адреса се прилага в браузъра, след като дойде индексът: изчаква се, вместо да се чете веднага
    const read = () => page.locator(".material-entry [data-price]").evaluateAll((nodes) => nodes.map((node) => Number(node.getAttribute("data-price"))));
    await expect.poll(async () => { const prices = await read(); return prices.length > 1 && prices.every((price, at) => at === 0 || prices[at - 1] <= price); }).toBe(true);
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
    for (const [url, card] of [["/podove/laminat?pokazi=produkti", ".material-entry"], ["/obekti/ofis", ".grid-catalog > div"], [`/tarsene?q=${encodeURIComponent("ламинат")}`, ".material-entry"]]) {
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

test.describe("продуктовата страница", () => {
  // продукт без цена и продукт с цена, намерени от списък (данните се сменят; адресите не са вписани тук)
  const pick = async (page, list, priced) => {
    await page.goto(list);
    await ready(page);
    const href = await page.$$eval(".cb .material-entry", (cards, want) => {
      const card = cards.find((one) => !!one.querySelector("[data-price]") === want);
      return card?.querySelector("a[href]")?.getAttribute("href") ?? null;
    }, priced);
    expect(href, `${list}: карта ${priced ? "с" : "без"} цена`).toBeTruthy();
    await page.goto(href);
  };

  test("без цена: „Поискайте цена“ води до запитване с готово съобщение за продукта", async ({ page }) => {
    await pick(page, "/steni?podredi=asc&stranitsa=99", false);
    await expect(page.locator("[data-price-on-request]")).toBeVisible();
    const ask = page.locator("a[data-ask-price]").first();
    await expect(ask).toHaveText("Поискайте цена");
    await ask.click();
    await expect(page.locator("#zapitvane h2").first()).toHaveText("Поискайте цена");
    await expect(page.locator('#zapitvane textarea[name="message"]').last()).toHaveValue(/Моля, изпратете ми цена за .+\./);
  });

  test("с цена: обикновеното запитване; редът за срока на доставка е до него, без обещан срок", async ({ page }) => {
    await pick(page, "/podove/laminat?podredi=asc", true);
    await expect(page.locator("a[data-ask-price]")).toHaveCount(0);
    const note = page.locator("[data-delivery-note]");
    await expect(note).toContainText("Срок на доставка");
    expect(await note.innerText()).not.toMatch(/\d/);
    // наличност не се показва никъде (решение № 41)
    await expect(page.locator("main")).not.toContainText(/в наличност|на склад/i);
  });

  test("картата с характеристики: без дълъг списък „уточнява се“; липсващото е зад „Още характеристики“", async ({ page }) => {
    await pick(page, "/podove/laminat?podredi=asc", true);
    const card = page.locator(".product-spec-card");
    await expect(card).toBeVisible();
    const open = await card.evaluate((node) => {
      const more = node.querySelector("details.spec-more");
      const rows = [...node.querySelectorAll("dd")].filter((dd) => !more?.contains(dd));
      return { unknown: rows.filter((dd) => /Уточнява се/.test(dd.textContent ?? "")).length, known: rows.filter((dd) => !/Уточнява се/.test(dd.textContent ?? "")).length };
    });
    // ламинатът има попълнени важни полета: извън „Още характеристики“ няма нито едно „уточнява се“
    expect(open.known).toBeGreaterThan(0);
    expect(open.unknown).toBe(0);
  });

  test("каталогът не чака визуализатора и 3D къщата", async ({ page }) => {
    const heavy = [];
    page.on("request", (request) => { if (/\/visualizer\/seg\/|ort-wasm|\.onnx|\/house\/|three/i.test(request.url())) heavy.push(request.url()); });
    await pick(page, "/podove/laminat", true);
    await page.waitForLoadState("networkidle");
    expect(heavy).toEqual([]);
  });
});

test("липсващ текст се показва само като маркер [TODO: …], не като истинска стойност", async ({ page }) => {
  await page.goto("/uslugi");
  const text = await page.locator("main").innerText();
  // докато content/needinfo.ts има непопълнен ключ за „Качване до етажа“, на негово място стои маркерът
  if (/\[TODO/.test(text)) expect(text).toMatch(/\[TODO: [^\]]+\]/);
  expect(text).not.toMatch(/\[Място за текст/);
});

test("блоковете за доверие не показват празно или временно съдържание", async ({ page }) => {
  for (const url of ["/", "/za-nas", "/shourum", "/kontakti", "/uslugi"]) {
    await page.goto(url);
    const main = page.locator("main");
    // временен текст и празни факти не стигат до клиента; непопълненото е скрито или е маркер [TODO: …]
    await expect(main, url).not.toContainText(/Lorem ipsum|Място за текст|предстои от М2|очаквайте скоро/i);
    await expect(main, url).not.toContainText(/\bundefined\b|\bNaN\b/);
    const hollow = await main.evaluate((node) => [...node.querySelectorAll("section")].filter((section) => !(section.textContent ?? "").trim() && !section.querySelector("img, picture, svg, canvas, video, iframe")).length);
    expect(hollow, `${url}: празни секции`).toBe(0);
  }
});
