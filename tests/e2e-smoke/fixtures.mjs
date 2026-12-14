// Общ тест за всички проверки с браузър: след всеки тест брои колко пъти е сработила предпазната мрежа при
// неуспешен преход между страници (components/NavRecover.tsx, DECISIONS.md № 146). Целта е нула: всяко сработване
// се отпечатва като ред „NAV-FALLBACK …“ и влиза в бележките към теста.
import { test as base } from "playwright/test";

export { expect } from "playwright/test";

export const test = base.extend({
  navFallbacks: [async ({ page }, use, info) => {
    await use();
    const log = await page.evaluate(() => sessionStorage.getItem("m2:nav-fallback")).catch(() => null);
    const list = log ? JSON.parse(log) : [];
    for (const url of list) {
      console.log(`NAV-FALLBACK ${info.project.name} ${info.title} → ${url}`);
      info.annotations.push({ type: "nav-fallback", description: url });
    }
  }, { auto: true }],
});
