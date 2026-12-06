import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const origin = process.argv[2] ?? "http://localhost:3000";
const output = "screenshots/performance/after";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  let materialRequests = 0;
  const workers = new Set();
  page.on("request", (request) => { if (new URL(request.url()).pathname === "/api/materiali") materialRequests++; });
  page.on("worker", (worker) => workers.add(worker.url()));
  await page.goto(origin + "/vizualizator", { waitUntil: "networkidle" });
  assert.equal(await page.locator("canvas").count(), 0);
  assert.equal(materialRequests, 0);
  await page.getByRole("button", { name: "Примерна кухня" }).click();
  const canvas = page.locator("canvas");
  await page.waitForFunction(() => document.querySelector("canvas")?.width > 300);
  const pixels = () => canvas.evaluate((el) => el.toDataURL());
  const initial = await pixels();
  const samples = page.getByRole("group", { name: "Изберете продукт" }).getByRole("button");
  const layers = page.locator(".studio-project-item");
  const apply = page.getByRole("button", { name: "Приложете", exact: true });
  await samples.nth(1).click();
  await apply.click();
  await layers.nth(0).waitFor();
  const first = await pixels();
  assert.notEqual(first, initial, "Applying the first sample should change the room pixels");
  const firstName = await layers.nth(0).locator("strong").textContent();
  await samples.nth(2).click();
  await apply.click();
  await page.waitForFunction((name) => {
    const current = document.querySelector(".studio-project-item strong");
    return current && current.textContent !== name;
  }, firstName);
  assert.equal(await layers.count(), 1);
  const second = await pixels();
  assert.notEqual(second, first, "Applying a different sample should replace the surface");
  await page.getByRole("group", { name: "Повърхност" }).getByRole("button", { name: "Стени" }).click();
  await samples.nth(1).click();
  await apply.click();
  await layers.nth(1).waitFor();
  const combined = await pixels();
  assert.notEqual(combined, second, "Adding the walls should change the room again");
  for (const layer of await layers.all()) {
    assert.ok(await layer.locator("a").getAttribute("href"));
    assert.ok(await layer.locator("img").getAttribute("src"));
    assert.ok(await layer.locator("small").textContent());
  }
  await page.locator(".m2-studio-toolbar").evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
  await page.screenshot({ path: output + "/studio-project-desktop.png", animations: "disabled" });

  await page.getByRole("button", { name: "Запазете стаята", exact: true }).click();
  await page.getByRole("button", { name: "Стаята е запазена" }).waitFor();
  await page.goto(origin + "/moyata-staya");
  await page.getByRole("link", { name: "Отворете проекта" }).click();
  await layers.nth(1).waitFor();
  assert.equal(await pixels(), combined, "The reopened project should reproduce the same room");
  await layers.nth(1).getByRole("button", { name: "Премахнете" }).click();
  await layers.nth(1).waitFor({ state: "detached" });
  assert.equal(await pixels(), second);
  await page.getByRole("group", { name: "Повърхност" }).getByRole("button", { name: "Стени" }).click();
  await samples.nth(1).click();
  await apply.click();
  await layers.nth(1).waitFor();

  await page.route("**/api/zapitvane", async (route) => route.fulfill({ json: { ok: true, demo: true } }));
  await page.getByRole("button", { name: "Запитване за всичко със снимка" }).click();
  await page.waitForURL(/moyata-staya\?staya=.+&snimka=1/);
  const form = page.locator("form").filter({ has: page.locator("input[name=email]") });
  assert.ok(await form.locator("input[name=attach]").isChecked());
  await form.locator("input[name=email]").fill("playwright@example.com");
  const [request] = await Promise.all([
    page.waitForRequest((request) => new URL(request.url()).pathname === "/api/zapitvane" && request.method() === "POST"),
    form.locator("button[type=submit]").click(),
  ]);
  const payload = request.postDataJSON();
  assert.equal(new Set(payload.products.map(({ href }) => href)).size, 2);
  assert.equal(payload.pictures.length, 1);
  assert.match(payload.pictures[0], /^data:image\/jpeg;base64,/);

  await page.goto(origin + "/vizualizator");
  await page.locator("input[type=file]").setInputFiles("public/visualizer/rooms/kuhnya/beauty.jpg");
  await samples.first().waitFor();
  await apply.click();
  assert.match(await page.locator(".m2-studio-error").textContent(), /четирите ъгъла/);
  const overlay = page.getByRole("button", { name: "Отбележете ъглите на повърхността" });
  const rect = await overlay.boundingBox();
  for (const [x, y] of [[.12,.58],[.82,.52],[.93,.92],[.09,.92]]) {
    await overlay.click({ position: { x: x * rect.width, y: y * rect.height } });
  }
  const uploaded = await pixels();
  await apply.click();
  await layers.first().waitFor();
  assert.notEqual(await pixels(), uploaded);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(origin + "/vizualizator");
  await page.getByRole("button", { name: "Баня", exact: true }).click();
  for (const [index, surface] of ["Под", "Стени", "Врата", "Санитария"].entries()) {
    await page.getByRole("group", { name: "Повърхност" }).getByRole("button", { name: surface, exact: true }).click();
    const previous = await pixels();
    await samples.first().click();
    await apply.click();
    await layers.nth(index).waitFor();
    assert.notEqual(await pixels(), previous, `Applying ${surface} should change the bathroom pixels`);
  }
  await canvas.evaluate((el) => el.scrollIntoView({ block: "start", behavior: "instant" }));
  await page.screenshot({ path: output + "/studio-project-mobile.png", animations: "disabled" });
  console.log("Studio passed: Apply changes pixels, replaces a surface, saves/reopens, removes, sends two products with a JPEG, applies to an upload, and renders four surfaces on mobile.");
  console.log("Compositing workers:", workers.size ? [...workers].join(", ") : "none observed");
} finally {
  await browser.close();
}
