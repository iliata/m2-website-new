/**
 * Проверка след полирането: шест ширини × основните страници.
 * За всяка: отговор 200, видимо заглавие, без хоризонтален скрол, без грешки в конзолата, без счупени снимки.
 * На началната: заглавието, двата бутона и разделите се виждат в първия екран, а ветрилото се подрежда при скрол.
 * Употреба: node scripts/check-polish.mjs [origin]   (сайтът трябва да върви; браузърите са на D:)
 */
import assert from "node:assert/strict";
process.env.PLAYWRIGHT_BROWSERS_PATH ??= "D:/dev-cache/ms-playwright";
const { chromium } = await import("playwright");

const origin = process.argv[2] ?? "http://localhost:3000";
const widths = [320, 375, 390, 768, 1024, 1440];
const routes = process.argv[3] ? process.argv[3].split(",") : [
  "/", "/produkti", "/podove", "/podove/laminat", "/podove/parket", "/steni", "/vrati/interiorni-vrati",
  "/banya", "/banya/plochki-granitogres-i-fayans", "/navan", "/pomeshtenia", "/pomoshtnik", "/shourum", "/vizualizator",
  "/podove/laminat/balterio-vitality-superb-aqua",
  "/banya/plochki-granitogres-i-fayans/blustyle-elite-calacatta-glossy-60-120",
  "/vrati/interiorni-vrati/vrata-deco-dre",
  "/steni/stenni-oblitsovki/skema-living-wall",
];
const ignore = /favicon|Download the React DevTools|\[HMR\]|\[Fast Refresh\]|webpack-hmr|net::ERR_ABORTED/;

const browser = await chromium.launch();
const failures = [];
let checked = 0;
try {
  for (const width of widths) {
    const mobile = width < 768;
    const context = await browser.newContext({ viewport: { width, height: mobile ? 780 : 900 }, isMobile: mobile, hasTouch: mobile });
    const page = await context.newPage();
    let errors = [];
    page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
    page.on("console", (m) => { if (m.type() === "error" && !ignore.test(m.text())) errors.push(m.text().slice(0, 200)); });
    for (const route of routes) {
      errors = [];
      const fail = (what) => failures.push(`${width}px ${route}: ${what}`);
      try {
        const response = await page.goto(origin + route, { waitUntil: "load" });
        if (response?.status() !== 200) { fail(`отговор ${response?.status()}`); continue; }
        await page.waitForTimeout(500);
        if (!(await page.locator("main h1").first().isVisible())) fail("няма видимо заглавие");
        const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        if (over > 1) fail(`хоризонтален скрол ${over}px`);
        const broken = await page.evaluate(() => [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.currentSrc).length);
        if (broken) fail(`${broken} счупени снимки`);
        if (route === "/") {
          const vh = page.viewportSize().height;
          for (const [name, sel] of [["заглавието", ".hc-title"], ["бутон „каталог“", ".hc-actions .fx-btn-wine"], ["бутон „шоурум“", ".hc-actions .hc-btn-line"], ["разделите", ".hc-cats"]]) {
            const box = await page.locator(sel).first().boundingBox();
            if (!box || box.y + box.height > vh + 1 || box.y < 0) fail(`${name} не е в първия екран`);
          }
          const span = await page.evaluate(() => document.querySelector(".hc").offsetHeight - innerHeight);
          await page.evaluate((y) => scrollTo(0, y), span + 90); // + височината на лентата
          await page.waitForTimeout(700);
          const p = await page.evaluate(() => parseFloat(document.querySelector(".hc").style.getPropertyValue("--p")));
          if (!(p > 0.95)) fail(`ветрилото не се подрежда при скрол (--p=${p})`);
        }
        if (errors.length) fail(`грешки: ${[...new Set(errors)].join(" | ")}`);
      } catch (e) { fail(String(e).slice(0, 160)); }
      checked++;
    }
    await context.close();
  }
} finally { await browser.close(); }
console.log(`${checked} проверки (${widths.length} ширини × ${routes.length} страници), ${failures.length} проблема`);
for (const f of failures) console.log(" ✗ " + f);
assert.equal(failures.length, 0);
