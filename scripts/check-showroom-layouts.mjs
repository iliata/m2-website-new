import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { chromium } from "playwright";

const [phase, origin = "http://localhost:3000"] = process.argv.slice(2);
assert.ok(["before", "after"].includes(phase));
const out = "screenshots/product-layouts";
const groups = {
  doors: ["/vrati/interiorni-vrati", "doors"],
  laminate: ["/podove/laminat", "boards"],
  parquet: ["/podove/parket", "boards"],
  vinyl: ["/podove/lvt-spc-nastilki", "boards"],
  tiles: ["/banya/plochki-granitogres-i-fayans", "tiles"],
  panels: ["/steni/stenni-oblitsovki", "panels"],
  sanitary: ["/banya/sanitaren-fayans?vid=umivalnitsi", "gallery"],
  furniture: ["/banya/sanitaren-fayans?vid=mebeli", "gallery"],
  taps: ["/banya/sanitaren-fayans?vid=smesiteli", "gallery"],
  trim: ["/podove/laysni", "details"],
  outdoor: ["/navan/deking", "boards"],
};
const preferredProduct = {
  furniture: "/banya/sanitaren-fayans/roca-claudia-unik-basic-shkaf-s-umivalnik-800-mm-byal-glants-a851926806",
};
await mkdir(`${out}/${phase}`, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
try {
  const fixtures = phase === "after" ? JSON.parse(await readFile(`${out}/fixtures.json`, "utf8")) : {};
  const makePage = (width) => browser.newPage({ viewport: { width, height: width <= 390 ? 844 : 960 }, isMobile: width <= 390, hasTouch: width <= 390, reducedMotion: "reduce" });
  async function visit(page, path) {
    const response = await page.goto(origin + path);
    assert.equal(response.status(), 200, path);
    assert.ok(await page.locator("main h1").first().isVisible(), path);
    return page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  }
  async function photo(page, part) {
    await page.waitForLoadState("networkidle");
    await page.screenshot({ path: `${out}/${phase}/${part}.png`, animations: "disabled" });
  }
  for (const [width, label] of [[1440, "desktop"], [390, "mobile"]]) {
    const page = await makePage(width);
    for (const path of phase === "after" ? ["/", "/v1", "/v2"] : ["/"]) {
      assert.ok(await visit(page, path) <= 1, path);
      await photo(page, `home${path.slice(1) ? "-" + path.slice(1) : ""}-${label}`);
      if (phase === "after" && path !== "/") {
        await page.locator("#home-collections").evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
        await photo(page, `home-${path.slice(1)}-collections-${label}`);
      }
    }

    for (const [name, [path, layout]] of Object.entries(groups)) {
      assert.ok(await visit(page, path) <= 1, path);
      const entry = page.locator(".material-entry").first();
      await entry.waitFor();
      if (phase === "after") assert.equal(await entry.getAttribute("data-layout"), layout, path);
      fixtures[name] ??= preferredProduct[name] ?? await entry.locator("a").first().getAttribute("href");
      if (width <= 390) await entry.evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
      await photo(page, `${name}-catalog-${label}`);
      if (phase === "after" && width === 1440 && name === "doors") {
        await entry.evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
        await photo(page, "doors-comparison-desktop");
      }
      if (phase === "after" && width === 390 && name === "tiles") {
        await page.getByRole("link", { name: "Вижте шарката" }).first().click();
        await page.locator("#sharka").waitFor();
      }
      assert.ok(await visit(page, fixtures[name]) <= 1, fixtures[name]);
      if (phase === "after") assert.ok(await page.locator(`[data-product-layout="${layout}"]`).count(), fixtures[name]);
      await photo(page, `${name}-product-${label}`);
      if (phase === "after" && name === "tiles") {
        await page.getByText("Пробвайте повторение на шарката", { exact: true }).click();
        assert.ok(await page.locator(".product-repeat").isVisible());
        await page.locator(".product-repeat").evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
        await photo(page, `tiles-pattern-${label}`);
      }
    }
    await page.close();
  }
  if (phase === "before") await writeFile(`${out}/fixtures.json`, JSON.stringify(fixtures, null, 2));
  if (phase === "after") {
    for (const width of [320, 375, 390, 768, 1024, 1440]) {
      const page = await makePage(width);
      for (const path of ["/", "/v1", "/v2", "/produkti", "/pomoshtnik", "/vizualizator", "/shourum", ...new Set(Object.values(groups).map(([path]) => path)), ...Object.values(fixtures)]) {
        assert.ok(await visit(page, path) <= 1, `${width}px ${path}`);
      }
      await page.close();
    }
  }
  console.log(`${phase}: captured ${Object.keys(groups).length} catalogue/product pairs at desktop and mobile widths`);
} finally {
  await browser.close();
}
