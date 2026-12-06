/**
 * Готовата снимка на ветрилото за телефон (public/img/hero/fan-mobile.webp).
 * Снима живото ветрило от началната страница, за да съвпадат точно. Пуска се след всяка промяна на мострите
 * (content/front.ts → frontHero.strips, start) или на вида на ветрилото (styles/front.css).
 * Употреба: node scripts/hero-fan-shot.mjs [адрес]   (сайтът трябва да върви; браузърите са на D:)
 */
process.env.PLAYWRIGHT_BROWSERS_PATH ??= "D:/dev-cache/ms-playwright";
const { chromium } = await import("playwright");
const { default: sharp } = await import("sharp");

const origin = process.argv[2] ?? "http://localhost:3000";
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, reducedMotion: "reduce" });
const page = await context.newPage();
await page.goto(origin + "/", { waitUntil: "networkidle" });
await page.evaluate(() => document.querySelector(".hc").setAttribute("data-live", ""));
await page.waitForFunction(() => [...document.querySelectorAll(".hf-strip img")].every((i) => i.complete && i.naturalWidth > 0));
await page.waitForTimeout(600);
const box = await page.locator(".hf-canvas").boundingBox();
// Точно цели пиксели: иначе снимката излиза с един ред повече и се разтяга.
const clip = { x: Math.round(box.x), y: Math.round(box.y), width: Math.round(box.width), height: Math.round(box.height) };
const png = await page.screenshot({ clip, animations: "disabled" });
const meta = await sharp(png).metadata();
await sharp(png).webp({ quality: 86 }).toFile("public/img/hero/fan-mobile.webp");
console.log(`public/img/hero/fan-mobile.webp ${meta.width}×${meta.height} (същите числа трябва да са в content/front.ts → frontHero.shot)`);
await browser.close();
