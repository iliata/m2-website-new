/**
 * Скрийншоти след всяка фаза: desktop 1440 и mobile 390, цяла страница.
 * Употреба: npm run screenshots -- <фаза> [път1 път2 …]
 *   npm run screenshots -- phase-0 /
 * Браузърът е в D:\dev-cache\ms-playwright (npm run browsers). Сайтът трябва да върви (npm run dev или npm start) на BASE_URL (по подразбиране http://localhost:3000).
 */
import "./env-d";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const [phase = "current", ...paths] = process.argv.slice(2);
const routes = paths.length ? paths : ["/"];
const base = process.env.BASE_URL ?? "http://localhost:3000";

/** височината на една снимка: под границата на Chromium (около 8192 px) */
const PART = 8000;

const viewports = [
  { name: "desktop-1440", width: 1440, height: 900, isMobile: false },
  { name: "mobile-390", width: 390, height: 844, isMobile: true },
];

async function main() {
  const { chromium } = await import("playwright");
  const outDir = path.join(process.cwd(), "screenshots", phase);
  await mkdir(outDir, { recursive: true });
  // SwiftShader: WebGL и без видеокарта (визуализаторът рисува с WebGL2).
  const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  try {
    for (const vp of viewports) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        deviceScaleFactor: 1,
        isMobile: vp.isMobile,
        hasTouch: vp.isMobile,
      });
      const page = await context.newPage();
      for (const route of routes) {
        await page.goto(new URL(route, base).toString(), { waitUntil: "networkidle" });
        // Изчакваме React да се закачи (иначе в dev появяването при скрол не е готово).
        await page.waitForTimeout(800);
        // Превърта до долу, за да се заредят мързеливите снимки, после обратно горе.
        await page.evaluate(async () => {
          for (let y = 0; y < document.body.scrollHeight; y += window.innerHeight) {
            window.scrollTo(0, y);
            await new Promise((r) => setTimeout(r, 250));
          }
          window.scrollTo(0, 0);
        });
        await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
        await page.evaluate(() => document.fonts.ready);
        // Визуализаторът: чакаме платното да нарисува стаята.
        if (await page.$("canvas[data-ready]")) await page.waitForSelector('canvas[data-ready="1"]', { timeout: 60000 });
        // Цяла страница: частите извън екрана иначе излизат празни. Картите се появяват с анимация при скрол
        // (`animation-timeline: view()`, .material-entry в styles/polish.css), а футърът е с content-visibility: auto.
        // За снимката анимацията се спира в крайното състояние и всичко се рисува; снимките се зареждат веднага.
        await page.addStyleTag({ content: ".material-entry { animation: none !important; } .ft-doors, .ft-main, .ft-brands, .fx > *, .product-edition ~ section { content-visibility: visible !important; }" });
        await page.evaluate(async () => {
          for (const img of Array.from(document.images)) img.loading = "eager";
          await Promise.all(Array.from(document.images).map((img) =>
            img.complete ? img.decode().catch(() => {}) : new Promise((r) => { img.addEventListener("load", r, { once: true }); img.addEventListener("error", r, { once: true }); })));
        });
        await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
        await page.waitForTimeout(1200);
        const slug = route === "/" ? "home" : route.replace(/^\/|\/$/g, "").replace(/\//g, "_").replace(/[?=&]/g, "-");
        const file = path.join(outDir, `${slug}-${vp.name}.png`);
        // Chromium рисува най-много около 8192 px наведнъж; по-надолу започва отначало (повторено начало на страницата).
        // Затова дългите страници се снимат на части по PART px: <име>.png, <име>-2.png, …
        const height = await page.evaluate(() => { window.scrollTo(0, 0); return document.documentElement.scrollHeight; });
        const files: string[] = [];
        for (let y = 0, n = 1; y < height; y += PART, n++) {
          const part = n === 1 ? file : file.replace(/\.png$/, `-${n}.png`);
          await page.screenshot({ path: part, fullPage: true, clip: { x: 0, y, width: vp.width, height: Math.min(PART, height - y) } });
          files.push(part);
        }
        console.log(files.join("\n"));
      }
      await context.close();
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
