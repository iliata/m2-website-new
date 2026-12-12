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
  "/banya", "/banya/plochki-granitogres-i-fayans", "/banya/sanitaren-fayans", "/banya/sanitaren-fayans/smesiteli", "/banya/sanitaren-fayans/toaletni-chinii",
  "/banya/sanitaren-fayans/promo-komplekti", "/steni/stenni-oblitsovki", "/navan", "/navan/deking", "/navan/izkustvena-treva", "/obekti", "/obekti/ofis", "/pomoshtnik", "/shourum", "/vizualizator",
  "/za-nas", "/blog", "/blog/form-at-wood-darveni-3d-paneli-sazdadeni-da-se-dokosvat",
  "/uslugi", "/kontakti", "/stranitsi/raboti-s-nas", "/obshti-uslovia", "/politika-za-poveritelnost",
  "/zapitvane", "/sravnenie", "/moyata-staya", "/tarsene",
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
          // Закачен първи екран: целият път; нисък телефон (не е закачен): 40% от екрана.
          const span = await page.evaluate(() => Math.max(document.querySelector(".hc").offsetHeight - innerHeight, innerHeight * 0.4));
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
  // Началната на телефони с различна височина: ветрилото има място, първо е готова снимка, после става живо.
  if (routes.includes("/")) {
    for (const [width, height] of [[320, 568], [375, 667], [360, 740], [390, 844], [412, 915]]) {
      const fail = (what) => failures.push(`${width}×${height} /: ${what}`);
      const context = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true });
      const page = await context.newPage();
      try {
        await page.goto(origin + "/", { waitUntil: "load" });
        await page.waitForTimeout(600);
        for (const [name, sel] of [["заглавието", ".hc-title"], ["бутон „каталог“", ".hc-actions .fx-btn-wine"], ["бутон „шоурум“", ".hc-actions .hc-btn-line"], ["разделите", ".hc-cats"]]) {
          const box = await page.locator(sel).first().boundingBox();
          if (!box || box.y + box.height > height + 1 || box.y < 0) fail(`${name} не е в първия екран`);
        }
        const fan = await page.evaluate(() => {
          const c = document.querySelector(".hf-canvas").getBoundingClientRect();
          const img = document.querySelector(".hf-shot img");
          return { h: c.height, w: c.width, shot: img.complete && img.naturalWidth > 1 && getComputedStyle(img.parentElement).visibility === "visible", live: document.querySelector(".hc").hasAttribute("data-live") };
        });
        if (fan.h < 120) fail(`ветрилото е само ${Math.round(fan.h)}px високо`);
        if (!fan.live && !fan.shot) fail("готовата снимка на ветрилото не се вижда");
        const span = await page.evaluate(() => Math.max(document.querySelector(".hc").offsetHeight - innerHeight, innerHeight * 0.4));
        await page.evaluate((y) => scrollTo(0, y), span + 90);
        await page.waitForTimeout(700);
        const after = await page.evaluate(() => ({ p: parseFloat(document.querySelector(".hc").style.getPropertyValue("--p")), live: document.querySelector(".hc").hasAttribute("data-live") }));
        if (!after.live) fail("ветрилото не става живо при скрол");
        if (!(after.p > 0.95)) fail(`ветрилото не се подрежда при скрол (--p=${after.p})`);
        const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        if (over > 1) fail(`хоризонтален скрол ${over}px`);
      } catch (e) { fail(String(e).slice(0, 160)); }
      checked++;
      await context.close();
    }
  }
} finally { await browser.close(); }
console.log(`${checked} проверки (${widths.length} ширини × ${routes.length} страници + началната на пет телефона), ${failures.length} проблема`);
for (const f of failures) console.log(" ✗ " + f);
assert.equal(failures.length, 0);
