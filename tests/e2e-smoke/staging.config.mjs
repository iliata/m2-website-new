// Проверката на навигацията срещу пробния сайт (заключен с Cloudflare Access):
//   SMOKE_BASE_URL=https://… CF_ACCESS_CLIENT_ID=… CF_ACCESS_CLIENT_SECRET=… npm run test:e2e:nav-staging
import { defineConfig } from "playwright/test";
import { existsSync } from "node:fs";

const localBrowserCache = "D:/dev-cache/ms-playwright";
if (existsSync(localBrowserCache)) process.env.PLAYWRIGHT_BROWSERS_PATH ??= localBrowserCache;
const baseURL = process.env.SMOKE_BASE_URL;
if (!baseURL) throw new Error("SMOKE_BASE_URL липсва: адресът на пробния сайт");
const id = process.env.CF_ACCESS_CLIENT_ID;
const secret = process.env.CF_ACCESS_CLIENT_SECRET;

export default defineConfig({
  testDir: ".",
  testMatch: ["navigation.spec.mjs", "door-prices.spec.mjs", "cx.spec.mjs", "collections.spec.mjs", "personal-pages.spec.mjs"],
  outputDir: "../../reports/e2e-smoke/staging-results",
  reporter: [["list"]],
  timeout: 120000,
  workers: 1,
  retries: 0,
  use: {
    baseURL,
    reducedMotion: "reduce",
    extraHTTPHeaders: id && secret ? { "CF-Access-Client-Id": id, "CF-Access-Client-Secret": secret } : {},
  },
  projects: [
    { name: "390x844", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
    { name: "1440x900", use: { viewport: { width: 1440, height: 900 } } },
  ],
});
