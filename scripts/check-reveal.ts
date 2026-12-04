/**
 * Проверка на плавното появяване (преглед, К2): никоя секция не бива да остане невидима.
 * Сценарии: 1) /podove → логото → / → скрол до долу; 2) / → много бърз скрол до долу.
 * Употреба: npx tsx scripts/check-reveal.ts (сайтът трябва да върви на BASE_URL, по подразбиране :3000).
 */
import "./env-d";

const base = process.env.BASE_URL ?? "http://localhost:3000";

async function main() {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch();
  let failed = false;
  try {
    for (const vp of [
      { width: 1440, height: 900 },
      { width: 390, height: 844 },
    ]) {
      const page = await browser.newPage({ viewport: vp });
      const hidden = () =>
        page.evaluate(() => {
          const all = [...document.querySelectorAll("[data-reveal]")];
          return { total: all.length, hidden: all.filter((e) => !e.hasAttribute("data-revealed")).length };
        });
      const fastScroll = () =>
        page.evaluate(async () => {
          for (let y = 0; y < document.documentElement.scrollHeight; y += 1800) {
            window.scrollTo({ top: y, behavior: "instant" });
            await new Promise((r) => setTimeout(r, 10));
          }
          window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" });
          await new Promise((r) => setTimeout(r, 300));
        });

      // 1) навигация от каталога към началната страница
      await page.goto(`${base}/podove`, { waitUntil: "networkidle" });
      await page.waitForTimeout(800);
      await page.click('header a[href="/"]');
      await page.waitForURL(`${base}/`);
      await page.waitForTimeout(800);
      await fastScroll();
      const nav = await hidden();

      // 2) бърз скрол при първо отваряне
      await page.goto(`${base}/`, { waitUntil: "networkidle" });
      await page.waitForTimeout(800);
      await fastScroll();
      const fast = await hidden();

      for (const [name, r] of [["навигация /podove → /", nav], ["бърз скрол", fast]] as const) {
        const ok = r.total > 0 && r.hidden === 0;
        if (!ok) failed = true;
        console.log(`${vp.width}px ${name}: ${r.total} секции, скрити ${r.hidden} ${ok ? "OK" : "ГРЕШКА"}`);
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
  if (failed) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
