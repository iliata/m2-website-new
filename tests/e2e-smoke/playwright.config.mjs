import { defineConfig } from "playwright/test";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const localBrowserCache = "D:/dev-cache/ms-playwright";
if (existsSync(localBrowserCache)) process.env.PLAYWRIGHT_BROWSERS_PATH ??= localBrowserCache;

export default defineConfig({
  testDir: ".",
  testMatch: "*.spec.mjs",
  outputDir: "../../reports/e2e-smoke/test-results",
  reporter: [["list"], ["./reporter.mjs"]],
  timeout: 35000,
  expect: { timeout: 3500 },
  workers: 2,
  retries: 0,
  use: {
    baseURL: "http://127.0.0.1:3097",
    serviceWorkers: "block",
    reducedMotion: "reduce",
    trace: "retain-on-failure",
    launchOptions: { args: [
      "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1",
      "--proxy-server=127.0.0.1:1",
      "--disable-background-networking",
      "--use-angle=swiftshader", "--enable-unsafe-swiftshader",
    ] },
  },
  projects: [
    { name: "390x844", use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
    { name: "1440x900", use: { viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: "node --use-system-ca --import ./tests/e2e-smoke/loopback.mjs node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3097",
    cwd: fileURLToPath(new URL("../../", import.meta.url)),
    url: "http://127.0.0.1:3097",
    reuseExistingServer: false,
    timeout: 30000,
    env: { NEXT_TELEMETRY_DISABLED: "1" },
  },
});
