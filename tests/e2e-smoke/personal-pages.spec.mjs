// Страниците с личен избор в адреса са готови страници (DECISIONS.md № 146): помощникът с предпочитания, сравнението,
// споделеният проект, двата изгледа за печат и конфигураторът, отворен от връзка. Изборът се чете в браузъра от
// статични файлове (/idx/finder.….json, /idx/v.….json); сървърът не рисува нищо при заявка.
import { expect, test } from "./fixtures.mjs";

const FLOORS = "/pomoshtnik?pomeshtenie=hol&vid=floors";
const settled = (page) => expect(page.locator(".dv-results")).not.toHaveAttribute("aria-busy", "true");

test("помощникът прилага вкуса, бюджета и условията в браузъра", async ({ page }) => {
  await page.goto(FLOORS);
  await expect(page.locator(".dv-card").first()).toBeVisible();
  await page.locator(".dv-chips a", { hasText: "Сиво" }).click();
  await expect(page).toHaveURL(/vizhiya=grey/);
  await settled(page);
  await expect(page.locator(".dv-results-head p")).toContainText("Сиво");
  await expect(page.locator('.dv-chips a[aria-current="true"]').first()).toContainText("Сиво");
  await expect(page.locator(".dv-why").first()).toContainText("Сиво");
  // директно отваряне на адрес с всички предпочитания: същата готова страница, подборът идва от файла
  await page.goto("/pomoshtnik?pomeshtenie=kuhnya&vid=floors&vizhiya=dark&byudzhet=35&nuzhdi=water");
  await settled(page);
  await expect(page.locator(".dv-results-head p")).toContainText(/до 35/i);
  await expect(page.locator("details.dv-more")).toHaveAttribute("open", "");
  const cards = page.locator(".dv-card");
  if (await cards.count()) await expect(page.locator(".dv-why").first()).toContainText("влага");
  else await expect(page.locator(".dv-empty")).toBeVisible();
});

test("сравнение, споделен проект и печат се четат от адреса в браузъра", async ({ page }) => {
  await page.goto(FLOORS);
  const buttons = page.locator(".discovery-compare-button");
  await buttons.nth(0).click();
  await buttons.nth(1).click();
  await page.locator(".discovery-tray a").click();
  await expect(page).toHaveURL(/\/sravnenie\?artikuli=/);
  await expect(page.locator(".dv-table thead th")).toHaveCount(3);
  expect(await page.locator(".dv-table tbody tr").count()).toBeGreaterThan(1);
  const ids = decodeURIComponent(new URL(page.url()).searchParams.get("artikuli")).split(",");
  expect(ids).toHaveLength(2);
  // „Премахнете“ води към същата страница с един продукт
  await page.locator(".discovery-remove").first().click();
  await expect(page.locator(".dv-table thead th")).toHaveCount(2);
  // без продукти: празното състояние, не грешка
  await page.goto("/sravnenie");
  await expect(page.locator("#cmp-title")).toBeVisible();

  // проект от връзка: в адреса са само стаята и id; името и кодът идват от справочника
  await page.goto(`/moyata-staya?spisak=hol.${ids.join(".")}`);
  await expect(page.locator("[data-project-shared] [data-project-item]")).toHaveCount(2);
  await expect(page.locator("h1")).toHaveText("Споделен проект");
  const code = await page.locator("[data-project-code]").first().innerText();
  expect(code.trim().length).toBeGreaterThan(0);
  await page.locator("[data-project-print]").click();
  await expect(page).toHaveURL(/\/moyata-staya\/pechat\?spisak=/);
  await expect(page.locator("[data-project-printview] [data-project-item]")).toHaveCount(2);
  await expect(page.locator("[data-project-printview] [data-project-code]").first()).toHaveText(code);
  expect(await page.locator(".pp-hours div").count()).toBeGreaterThan(0);
  // продукт, който го няма в каталога, се брои като липсващ, без грешка
  await page.goto("/moyata-staya?spisak=hol.item-999999999");
  await expect(page.locator("[data-project-shared]")).toBeVisible();
  await expect(page.locator("[data-project-item]")).toHaveCount(0);
});

test("връзка към конфигуратора отваря същата врата и адресът ѝ остава", async ({ page }) => {
  await page.goto("/konfigurator-vrati");
  const first = page.locator('[data-door-option^="model:"]').first();
  await expect(first).toBeVisible();
  await first.click();
  await expect(page).toHaveURL(/\/konfigurator-vrati\?.*m=/);
  const link = page.url();
  const option = await first.getAttribute("data-door-option");
  await page.goto("/");
  await page.goto(link, { waitUntil: "networkidle" });
  await expect(page.locator(`[data-door-option="${option}"] input`)).toBeChecked();
  expect(page.url()).toBe(link);
  // печатът чете същата връзка
  await page.goto(link.replace("/konfigurator-vrati?", "/konfigurator-vrati/pechat?"));
  await expect(page.locator("[data-door-printview] [data-door-print-lines] tr").first()).toBeVisible();
});

test("страницата на продукт не зарежда други страници предварително", async ({ page }) => {
  const early = [];
  page.on("request", (request) => { if (request.headers()["next-router-prefetch"]) early.push(request.url()); });
  await page.goto("/podove/laminat");
  const href = await page.locator(".cb .material-entry a[href]").first().getAttribute("href");
  await page.goto(href, { waitUntil: "networkidle" });
  await page.waitForTimeout(3000);
  expect(early).toEqual([]);
});
