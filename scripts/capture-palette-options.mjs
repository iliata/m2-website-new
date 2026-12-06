import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";

const origin = process.argv[2] ?? "http://localhost:3000";
const output = "screenshots/performance/colors";
const palettes = {
  graphite: "",
  limestone: `
    --m2-bg: #f3eadc;
    --m2-surface: #f9f2e7;
    --m2-fg: #362b24;
    --m2-fg-secondary: #58483a;
    --m2-showroom: #403126;
    --m2-showroom-soft: #503b2d;
    --m2-accent-light: #e6c19a;
    --m2-panel: #eadbc7;
    --m2-house-bg: #eadecc;
    --m2-line: #d3c3b0;
  `,
  jade: `
    --m2-bg: #e6ede7;
    --m2-surface: #f3f8f2;
    --m2-fg: #21372b;
    --m2-fg-secondary: #465e54;
    --m2-showroom: #1b392d;
    --m2-showroom-soft: #294536;
    --m2-accent-light: #bdcc99;
    --m2-panel: #d3e2d4;
    --m2-house-bg: #dce8dd;
    --m2-line: #bdcfc2;
  `,
};

await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });
  for (const [name, overrides] of Object.entries(palettes)) {
    await page.goto(origin, { waitUntil: "networkidle" });
    if (overrides) await page.addStyleTag({ content: `:root { ${overrides} }` });
    await page.locator("#shourum").evaluate((section) => window.scrollTo({ top: section.offsetTop - 135, behavior: "instant" }));
    await page.waitForLoadState("networkidle");
    await page.screenshot({ path: `${output}/${name}.png`, animations: "disabled" });
  }
} finally {
  await browser.close();
}
