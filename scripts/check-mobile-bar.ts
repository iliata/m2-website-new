/**
 * Проверка на лентата долу на телефон (преглед К4): видима на телефон, скрита на компютър и във визуализатора,
 * не закрива долната част, скрива се при писане и когато формата за запитване е на екрана.
 * Употреба: npx tsx scripts/check-mobile-bar.ts (сайтът трябва да върви на BASE_URL).
 */
import "./env-d";

const base = process.env.BASE_URL ?? "http://localhost:3000";
const PRODUCT = "/podove/lvt-spc-nastilki/kahrs-wood-design";

async function main() {
  const { chromium } = await import("playwright");
  const browser = await chromium.launch();
  const results: [string, boolean][] = [];
  try {
    const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const bar = () =>
      phone.evaluate(`(() => {
        const b = document.querySelector(".m-bar");
        if (!b) return { exists: false, shown: false, top: 0 };
        const r = b.getBoundingClientRect();
        return { exists: true, shown: getComputedStyle(b).display !== "none" && r.top < innerHeight - 1, top: r.top };
      })()`) as Promise<{ exists: boolean; shown: boolean; top: number }>;
    const settle = () => phone.waitForTimeout(500);

    await phone.goto(`${base}/`, { waitUntil: "networkidle" });
    await settle();
    results.push(["телефон, начало: лентата се вижда", (await bar()).shown]);

    // най-долу: последният елемент на долната част е над лентата
    await phone.evaluate(`window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" })`);
    await settle();
    const lastBottom = (await phone.evaluate(`(() => {
      const els = [...document.querySelectorAll("footer a, footer p, footer span")].filter(e => e.getBoundingClientRect().height > 0);
      return Math.max(...els.map(e => e.getBoundingClientRect().bottom));
    })()`)) as number;
    const b1 = await bar();
    results.push([`долната част не е закрита (последен ред ${Math.round(lastBottom)} ≤ лента ${Math.round(b1.top)})`, lastBottom <= b1.top + 0.5]);

    // каталогът: чиповете не бива да разширяват страницата (иначе лентата излиза извън екрана)
    await phone.goto(`${base}/podove`, { waitUntil: "networkidle" });
    await settle();
    const wide = (await phone.evaluate(`document.documentElement.scrollWidth`)) as number;
    results.push([`каталог: страницата е широка колкото телефона (${wide} px), лентата се вижда`, wide <= 390 && (await bar()).shown]);

    // формата за запитване на страницата на продукта
    await phone.goto(`${base}${PRODUCT}`, { waitUntil: "networkidle" });
    await settle();
    results.push(["продукт, горе: лентата се вижда", (await bar()).shown]);
    await phone.evaluate(`document.querySelector("[data-bar-hide]")?.scrollIntoView({ block: "center", behavior: "instant" })`);
    await settle();
    results.push(["формата за запитване е на екрана: лентата е скрита", !(await bar()).shown]);

    // писане в поле (страницата за търсене)
    await phone.goto(`${base}/tarsene`, { waitUntil: "networkidle" });
    await settle();
    results.push(["търсене, преди писане: лентата се вижда", (await bar()).shown]);
    await phone.focus('main input[name="q"]');
    await settle();
    results.push(["писане в поле: лентата е скрита", !(await bar()).shown]);

    await phone.goto(`${base}/vizualizator`, { waitUntil: "networkidle" });
    await settle();
    results.push(["визуализатор: лентата я няма", !(await bar()).exists]);
    await phone.close();

    const desk = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await desk.goto(`${base}/`, { waitUntil: "networkidle" });
    const shownDesk = (await desk.evaluate(`getComputedStyle(document.querySelector(".m-bar")).display !== "none"`)) as boolean;
    results.push(["компютър: лентата не се вижда", !shownDesk]);
    await desk.close();
  } finally {
    await browser.close();
  }
  for (const [name, ok] of results) console.log(`${ok ? "OK    " : "ГРЕШКА"} ${name}`);
  if (results.some(([, ok]) => !ok)) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
