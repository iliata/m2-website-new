/**
 * Проверка на плавното появяване (преглед, К2): никоя секция не бива да остане невидима.
 * Сценарии: 1) /podove → логото → / → скрол до долу; 2) / преди скрол (на телефон всичко се вижда веднага,
 * на компютър движението чака); 3) / → много бърз скрол до долу. Секциите са `[data-rv]` (styles/front.css).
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
      // Секциите са [data-rv]; наблюдателят им слага data-in. „Скрита“ е секция, която наистина не се вижда
      // (прозрачност под 0,95; преход извън екрана може да застине малко преди края), независимо от атрибута; „изместена“ е секция, която още е с transform.
      const count = () =>
        page.evaluate(() => {
          const all = [...document.querySelectorAll("[data-rv]")];
          // преход извън екрана може да застине на част от пиксела преди края; брои се само видимо изместване (над 1 px
          // или над 1% мащаб или завъртане)
          const rows = all.map((e) => {
            const s = getComputedStyle(e);
            const r = e.getBoundingClientRect();
            const m = new DOMMatrixReadOnly(s.transform === "none" ? undefined : s.transform);
            const moved = Math.abs(m.e) > 1 || Math.abs(m.f) > 1 || Math.abs(m.a - 1) > 0.01 || Math.abs(m.d - 1) > 0.01 || Math.abs(m.b) > 0.01;
            // същата граница като на наблюдателя (FrontMotion.tsx): долните 8% на екрана не се броят, праг 8% от височината;
            // тук с запас (15%), за да не се брои секция точно на ръба
            const seen = Math.min(r.bottom, innerHeight * 0.92) - Math.max(r.top, 0);
            return { off: Number(s.opacity) < 0.95, moved, onScreen: r.height > 0 && seen / r.height >= 0.15 };
          });
          return {
            total: all.length,
            marked: all.filter((e) => e.hasAttribute("data-in")).length,
            hidden: rows.filter((r) => r.off).length,
            moved: rows.filter((r) => r.moved).length,
            // истинската грешка: секция, която е на екрана и пак не се вижда
            stuck: rows.filter((r) => r.onScreen && (r.off || r.moved)).length,
          };
        });
      // изчаква преходите да свършат (най-дългият е ~1,2 s плюс закъснението по ред)
      const hidden = async () => {
        await page.waitForTimeout(2200);
        return count();
      };
      const fastScroll = () =>
        page.evaluate(async () => {
          for (let y = 0; y < document.documentElement.scrollHeight; y += 1800) {
            window.scrollTo({ top: y, behavior: "instant" });
            await new Promise((r) => setTimeout(r, 10));
          }
          window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" });
          await new Promise((r) => setTimeout(r, 300));
        });

      // бавно нагоре през цялата страница: пропуснатите при бързия скрол секции трябва да се покажат, щом дойдат на екрана
      const walkBack = async () => {
        let stuck = 0;
        const step = Math.round(vp.height * 0.5);
        for (let y = await page.evaluate(() => scrollY); y > -step; y -= step) {
          await page.evaluate((top) => window.scrollTo({ top: Math.max(0, top), behavior: "instant" }), y);
          await page.waitForTimeout(150);
        }
        await page.waitForTimeout(2200);
        const end = await count();
        stuck += end.hidden + end.moved;
        return { ...end, stuck };
      };

      // 1) навигация от каталога към началната страница
      await page.goto(`${base}/podove`, { waitUntil: "networkidle" });
      await page.waitForTimeout(800);
      await page.click('header a[href="/"]');
      await page.waitForURL(`${base}/`);
      await page.waitForTimeout(800);
      await fastScroll();
      const nav = await hidden();
      const navBack = await walkBack();

      // 2) преди скрол: на телефон (до 900 px) всичко се вижда веднага, без прозрачност и без изместване;
      //    на компютър секциите под първия екран чакат скрити (движението е запазено)
      await page.goto(`${base}/`, { waitUntil: "networkidle" });
      await page.waitForTimeout(800);
      const before = await count();
      const phone = vp.width <= 900;
      const beforeOk = before.total > 0 && (phone ? before.hidden === 0 && before.moved === 0 : before.hidden > 0);
      if (!beforeOk) failed = true;
      console.log(
        `${vp.width}px преди скрол: ${before.total} секции, скрити ${before.hidden}, изместени ${before.moved} ` +
          `(${phone ? "телефон: очакват се 0 и 0" : "компютър: очакват се скрити под първия екран"}) ${beforeOk ? "OK" : "ГРЕШКА"}`,
      );

      // 3) бърз скрол при първо отваряне
      await fastScroll();
      const fast = await hidden();
      const fastBack = await walkBack();

      // след бърз скрол: нищо на екрана не бива да е скрито; пропуснатите над екрана секции чакат (на компютър)
      for (const [name, r] of [["навигация /podove → /, бърз скрол", nav], ["първо отваряне, бърз скрол", fast]] as const) {
        const ok = r.total > 0 && r.stuck === 0 && (!phone || (r.hidden === 0 && r.moved === 0));
        if (!ok) failed = true;
        console.log(
          `${vp.width}px ${name}: ${r.total} секции, отбелязани ${r.marked}, скрити на екрана ${r.stuck}, ` +
            `чакащи извън екрана ${r.hidden} ${ok ? "OK" : "ГРЕШКА"}`,
        );
      }
      // след като цялата страница е минала през екрана: нито една скрита или изместена секция
      for (const [name, r] of [["навигация /podove → /, обратно нагоре", navBack], ["първо отваряне, обратно нагоре", fastBack]] as const) {
        const ok = r.total > 0 && r.hidden === 0 && r.moved === 0;
        if (!ok) failed = true;
        console.log(`${vp.width}px ${name}: ${r.total} секции, скрити ${r.hidden}, изместени ${r.moved} ${ok ? "OK" : "ГРЕШКА"}`);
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
